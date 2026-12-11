package app.nobars.core

import kotlinx.serialization.json.*
import java.io.File
import kotlin.test.*

class VectorTest {
    private val v = Json.parseToJsonElement(File(System.getProperty("vectors")).readText()).jsonObject

    @Test fun groupKeysMatchReference() {
        for (g in v["groups"]!!.jsonArray.map { it.jsonObject }) {
            val keys = GroupKeys(g["code"]!!.jsonPrimitive.content)
            assertEquals(g["tag"]!!.jsonPrimitive.content, keys.discoveryTag)
            assertEquals(g["key"]!!.jsonPrimitive.content, keys.key.toHex())
        }
    }

    @Test fun opensAndVerifiesReferencePackets() {
        val key = GroupKeys(v["sealedWithGroup"]!!.jsonPrimitive.content).key
        for (p in v["packets"]!!.jsonArray.map { it.jsonObject }) {
            val opened = assertNotNull(MeshCrypto.open(p["sealed"]!!.jsonPrimitive.content.hexToBytes(), key))
            assertTrue(MeshCrypto.verify(opened), "signature for ${opened.kind}")
            assertEquals(p["signingBytes"]!!.jsonPrimitive.content, MeshCrypto.signingBytes(opened).toHex())
            assertEquals(p["packet"]!!.jsonObject["id"]!!.jsonPrimitive.content, opened.id)
        }
    }

    @Test fun referenceSeedGivesSameKeyAsIos() {
        val packet = v["packets"]!!.jsonArray[0].jsonObject["packet"]!!.jsonObject
        val signer = SigningKey(v["signingKeySeed"]!!.jsonPrimitive.content.hexToBytes())
        assertEquals(packet["senderKey"]!!.jsonPrimitive.content, java.util.Base64.getEncoder().encodeToString(signer.publicKey))
    }

    @Test fun rejectsTamperedReferencePacket() {
        val bad = assertNotNull(MeshPacket.fromJson(v["badSignature"]!!.toString()))
        assertFalse(MeshCrypto.verify(bad))
    }
}

class CryptoTest {
    private val keys = GroupKeys("ci")
    private val me = SigningKey()

    private fun signed() = MeshPacket(kind = MeshPacket.Kind.LOCATION, senderName = "Asha",
        latitude = 28.4744, longitude = 77.504, isEmergency = true).also { MeshCrypto.sign(it, me) }

    @Test fun roundTripSurvivesRelay() {
        val opened = assertNotNull(MeshCrypto.open(MeshCrypto.seal(signed(), keys.key), keys.key))
        opened.ttl -= 4
        val again = assertNotNull(MeshCrypto.open(MeshCrypto.seal(opened, keys.key), keys.key))
        assertTrue(MeshCrypto.verify(again))
    }

    @Test fun wrongGroupCannotOpen() {
        assertNull(MeshCrypto.open(MeshCrypto.seal(signed(), keys.key), GroupKeys("other").key))
    }

    @Test fun tamperingRejected() {
        val sealed = MeshCrypto.seal(signed(), keys.key)
        sealed[sealed.size - 20] = (sealed[sealed.size - 20].toInt() xor 1).toByte()
        assertNull(MeshCrypto.open(sealed, keys.key))
        val p = signed(); val edited = p.copy(isEmergency = false).also { it.senderKey = p.senderKey; it.signature = p.signature }
        assertFalse(MeshCrypto.verify(edited))
    }

    @Test fun pins() {
        val pins = KeyPins()
        assertEquals(KeyPins.Result.NEW, pins.check("A", byteArrayOf(1)))
        assertEquals(KeyPins.Result.MATCH, pins.check("A", byteArrayOf(1)))
        assertEquals(KeyPins.Result.MISMATCH, pins.check("A", byteArrayOf(2)))
    }
}

class RouterAndFramingTest {
    @Test fun routerDedupesAndDecrements() {
        val r = MeshRouter()
        val p = MeshPacket(ttl = 2, kind = MeshPacket.Kind.MESSAGE, senderName = "A", text = "x")
        val d = assertIs<MeshRouter.Decision.Deliver>(r.receive(p))
        assertEquals(1, d.forward?.ttl)
        assertEquals(MeshRouter.Decision.Drop, r.receive(p))
        assertNull(assertIs<MeshRouter.Decision.Deliver>(MeshRouter().receive(p.copy(ttl = 1))).forward)
    }

    @Test fun framingRoundTripOutOfOrder() {
        val msg = ByteArray(1000) { it.toByte() }
        val frames = BleFraming.split(msg, seq = 42, maxFrame = 182)
        assertTrue(frames.size > 1)
        val r = BleFraming.Reassembler()
        val results = frames.reversed().map { r.accept(it) }
        assertContentEquals(msg, results.last())
        assertTrue(results.dropLast(1).all { it == null })
    }

    @Test fun framingSingle() {
        val r = BleFraming.Reassembler()
        assertContentEquals(byteArrayOf(9), r.accept(BleFraming.split(byteArrayOf(9), 1, 20).single()))
    }
}

/**
 * Writes protocol/vectors-android.json: packets sealed and signed by this
 * Kotlin code, which the iOS tests then open and verify. Run with
 * `gradle :core:test -PwriteVectors` after changing the format.
 */
class AndroidVectorWriter {
    @Test fun write() {
        val out = System.getProperty("writeVectors") ?: return
        val key = GroupKeys("fest24")
        val signer = SigningKey("000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f".hexToBytes())
        val packets = listOf(
            MeshPacket(kind = MeshPacket.Kind.MESSAGE, senderName = "Asha", text = "from android: gate 3 → stage", timestamp = 784555123.456),
            MeshPacket(ttl = 9, kind = MeshPacket.Kind.LOCATION, senderName = "Asha", latitude = 28.4744, longitude = 77.504, isEmergency = true, timestamp = 784555200.125),
            MeshPacket(ttl = 1, kind = MeshPacket.Kind.HELLO, senderName = "Asha", timestamp = 784555300.0),
            MeshPacket(kind = MeshPacket.Kind.CALL, senderName = "Asha", text = "invite", to = "Arjun", timestamp = 784555400.5),
            MeshPacket(kind = MeshPacket.Kind.VOICE, senderName = "Asha", to = "Arjun", seq = 7, audio = ByteArray(160) { (it * 3).toByte() }, timestamp = 784555401.0),
            MeshPacket(kind = MeshPacket.Kind.VIDEO, senderName = "Asha", to = "Arjun", seq = 3, audio = byteArrayOf(-1, -40, -1, -32) + ByteArray(96) { it.toByte() }, timestamp = 784555402.0),
        ).onEach { MeshCrypto.sign(it, signer) }
        val json = buildJsonObject {
            put("group", "fest24")
            put("packets", buildJsonArray {
                packets.forEach { p -> add(buildJsonObject {
                    put("id", p.id); put("kind", p.kind.wire)
                    put("signingBytes", MeshCrypto.signingBytes(p).toHex())
                    put("sealed", MeshCrypto.seal(p, key.key).toHex())
                }) }
            })
        }
        File(out).writeText(Json { prettyPrint = true }.encodeToString(JsonObject.serializer(), json) + "\n")
    }
}

class FramingLayoutTest {
    /** Byte layout must match the iOS framer exactly. */
    @Test fun headerLayout() {
        val f = BleFraming.split(byteArrayOf(0xAB.toByte()), seq = 0x01020304, maxFrame = 20).single()
        assertContentEquals(byteArrayOf(1, 1, 2, 3, 4, 0, 1, 0xAB.toByte()), f)
    }
}

class MuLawTest {
    // Same values the iOS encoder produces, so voice crosses platforms intact.
    @Test fun matchesIosEncoder() {
        val cases = mapOf(0f to 0xFF, 0.5f to 0x8F, -0.5f to 0x0F, 1f to 0x80, -1f to 0x00, 0.01f to 0xE3, -0.25f to 0x1F)
        for ((x, b) in cases) assertEquals(b, MuLaw.encode(x).toInt() and 0xFF, "encode($x)")
        assertEquals(0f, MuLaw.decode(0xFF.toByte()))
        assertEquals(0.5115966796875f, MuLaw.decode(0x8F.toByte()))
    }

    @Test fun voicePacketFitsBluetoothFraming() {
        val p = MeshPacket(kind = MeshPacket.Kind.VOICE, senderName = "Swastik's iPhone", to = "Pixel 8",
            seq = 123_456, audio = ByteArray(MuLaw.CHUNK_SAMPLES) { MuLaw.encode(0.2f) })
        MeshCrypto.sign(p, SigningKey())
        val sealed = MeshCrypto.seal(p, GroupKeys("calls").key)
        assertTrue(sealed.size < 2_400, "sealed voice packet is ${sealed.size} bytes")
        // Even at the minimum Bluetooth MTU it must split into <= 255 frames.
        assertTrue(BleFraming.split(sealed, 1, 20).size <= 255)
        assertEquals(p.audio!!.toList(), MeshCrypto.open(sealed, GroupKeys("calls").key)!!.audio!!.toList())
    }

    @Test fun videoFrameFitsBluetoothFraming() {
        // Largest frame the camera code sends, at a typical negotiated MTU (185).
        val p = MeshPacket(kind = MeshPacket.Kind.VIDEO, senderName = "Swastik's iPhone", to = "Pixel 8",
            seq = 99_999, audio = ByteArray(16_000) { (it * 7).toByte() })
        MeshCrypto.sign(p, SigningKey())
        val sealed = MeshCrypto.seal(p, GroupKeys("calls").key)
        assertTrue(BleFraming.split(sealed, 1, 182).size <= 255, "sealed video frame is ${sealed.size} bytes")
        val opened = MeshCrypto.open(sealed, GroupKeys("calls").key)!!
        assertEquals(MeshPacket.Kind.VIDEO, opened.kind)
        assertTrue(MeshCrypto.verify(opened))
        assertEquals(p.audio!!.toList(), opened.audio!!.toList())
    }

    @Test fun roundTripIsClose() {
        var x = -1f
        while (x <= 1f) {
            val y = MuLaw.decode(MuLaw.encode(x))
            assertTrue(kotlin.math.abs(x - y) <= 0.03f, "x=$x y=$y")
            x += 0.01f
        }
    }
}


class MeshMediaTest {
    @Test fun opusPayloadPacksAndUnpacks() {
        val frames = listOf(byteArrayOf(1, 2, 3), ByteArray(300) { 7 }, ByteArray(0))
        val packed = MeshAudioPayload.pack(frames)
        assertTrue(MeshAudioPayload.isOpus(packed))
        assertEquals(frames.map { it.toList() }, MeshAudioPayload.unpack(packed)!!.map { it.toList() })
        assertTrue(!MeshAudioPayload.isOpus(ByteArray(1_280) { 0x4F }), "1280 bytes is always mu-law")
    }

    @Test fun annexBSplitsIntoNalUnits() {
        val f = byteArrayOf(0, 0, 0, 1, 0x67, 1, 2, 0, 0, 1, 0x68, 3, 0, 0, 0, 1, 0x65, 9, 9)
        val nals = MeshVideoPayload.nalUnits(f)
        assertEquals(listOf(7, 8, 5), nals.map { MeshVideoPayload.nalType(it) })
        assertTrue(MeshVideoPayload.isH264(f)); assertTrue(MeshVideoPayload.isKeyframe(f))
        assertTrue(MeshVideoPayload.isJpeg(byteArrayOf(-1, -40, 0)))
    }

    @Test fun resampleRoundTripKeepsLevel() {
        val x = FloatArray(800) { kotlin.math.sin(it / 10f) * 0.5f }
        val y = Resample.down6(Resample.up6(x))
        assertTrue(x.indices.drop(2).dropLast(2).all { kotlin.math.abs(x[it] - y[it]) < 0.05f })
    }
}


class RelayEnvelopeTest {
    /** Same bytes as iOS testRelayEnvelopeMatchesAndroid: proves both phones agree. */
    @Test fun envelopeMatchesIos() {
        val id = "00112233-4455-6677-8899-AABBCCDDEEFF"
        val env = RelayEnvelope.wrap(byteArrayOf(1, 2, 3), id, 7, RelayEnvelope.CONTROL)
        assertEquals("4e4252310007" + "00112233445566778899aabbccddeeff" + "010203", env.joinToString("") { "%02x".format(it) })
        val u = RelayEnvelope.unwrap(env)!!
        assertEquals(id, u.id); assertEquals(7, u.ttl); assertEquals(0, u.traffic); assertEquals(listOf<Byte>(1, 2, 3), u.sealed.toList())
        assertEquals(3, RelayEnvelope.unwrap(RelayEnvelope.withTtl(env, 3))!!.ttl)
        assertTrue(RelayEnvelope.unwrap(byteArrayOf(9, 9, 9)) == null)
        val seen = RelaySeen(2)
        assertTrue(seen.insert(id)); assertTrue(!seen.insert(id))
    }
}
