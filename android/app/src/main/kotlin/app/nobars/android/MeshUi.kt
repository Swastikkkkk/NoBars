package app.nobars.android

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke as DrawStroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin

internal val Accent = Color(0xFF7A61FF)
internal val AccentDeep = Color(0xFF5438E6)
internal val Mint = Color(0xFF40E09E)
internal val Alert = Color(0xFFFF4554)
internal val Bg1 = Color(0xFF09090F)
internal val Bg2 = Color(0xFF040406)
internal val Card = Color.White.copy(alpha = 0.05f)
internal val Stroke = Color.White.copy(alpha = 0.09f)

/** Same palette as the iPhone app: stable colours per name. */
internal fun avatarColors(name: String): List<Color> {
    val all = listOf(
        listOf(Color(0xFF8C6BFF), Color(0xFF5438DB)), listOf(Color(0xFF40B3FF), Color(0xFF1F66E6)),
        listOf(Color(0xFF40E09E), Color(0xFF128C73)), listOf(Color(0xFFFF8C66), Color(0xFFE64766)),
        listOf(Color(0xFFFFC74D), Color(0xFFF28026)), listOf(Color(0xFFF273D9), Color(0xFF9940D9)),
    )
    var h = 0
    name.forEach { h = (h * 31 + it.code) and 0x7fffffff }
    return all[h % all.size]
}

/** Near-black with a soft aurora at the top, matching iOS. */
@Composable
internal fun Backdrop(modifier: Modifier = Modifier) {
    Box(modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Bg1, Bg2)))) {
        Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Accent.copy(alpha = 0.26f), Color.Transparent),
            center = Offset(180f, -40f), radius = 1100f)))
        Box(Modifier.fillMaxSize().background(Brush.radialGradient(listOf(Mint.copy(alpha = 0.09f), Color.Transparent),
            center = Offset(1100f, 60f), radius = 900f)))
    }
}

@Composable
internal fun Avatar(name: String, size: Int, modifier: Modifier = Modifier) {
    Box(modifier.size(size.dp).clip(CircleShape).background(Brush.linearGradient(avatarColors(name)))
        .border(0.5.dp, Color.White.copy(alpha = 0.2f), CircleShape), contentAlignment = Alignment.Center) {
        Text(initialsOf(name), color = Color.White, fontSize = (size * 0.38f).sp, fontWeight = FontWeight.SemiBold)
    }
}

internal fun initialsOf(name: String) = name.split(' ').filter { it.isNotBlank() }.take(2).joinToString("") { it.first().uppercase() }.ifEmpty { "?" }

/**
 * The live mesh: radar sweep, you in the middle, direct buddies on the inner
 * ring and buddies through other phones on the outer ring, linked to you.
 */
@Composable
internal fun MeshRadar(s: MeshState, modifier: Modifier = Modifier) {
    val t = rememberInfiniteTransition(label = "radar")
    val sweep by t.animateFloat(0f, 360f, infiniteRepeatable(tween(4000, easing = LinearEasing)), label = "sweep")
    val beat by t.animateFloat(0f, 1f, infiniteRepeatable(tween(1100), RepeatMode.Reverse), label = "beat")
    val measurer = rememberTextMeasurer()
    val me = s.me
    // Measure labels once per crew change, not every animation frame.
    val names = s.connected + s.viaMesh
    val labels = androidx.compose.runtime.remember(names) {
        names.associateWith { n ->
            val via = n in s.viaMesh
            measurer.measure(initialsOf(n), TextStyle(color = Color.White, fontSize = (if (via) 10 else 12).sp, fontWeight = FontWeight.SemiBold)) to
                measurer.measure(n.substringBefore(' '), TextStyle(color = Color.White.copy(alpha = 0.75f), fontSize = 10.sp, fontWeight = FontWeight.SemiBold))
        }
    }
    val you = androidx.compose.runtime.remember { measurer.measure("You", TextStyle(color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)) }
    Canvas(modifier.aspectRatio(1f)) {
        val c = center
        val r = size.minDimension / 2
        for (i in 1..4) drawCircle(Color.White.copy(alpha = if (i == 4) 0.10f else 0.06f), r * i / 4f, c, style = DrawStroke(1.dp.toPx(),
            pathEffect = if (i == 2) PathEffect.dashPathEffect(floatArrayOf(4f, 10f)) else null))
        drawLine(Color.White.copy(alpha = 0.04f), Offset(0f, c.y), Offset(size.width, c.y))
        drawLine(Color.White.copy(alpha = 0.04f), Offset(c.x, 0f), Offset(c.x, size.height))
        if (s.live) rotate(sweep, c) {
            drawCircle(Brush.sweepGradient(listOf(Color.Transparent, Color.Transparent, Accent.copy(alpha = 0.32f), Color.White.copy(alpha = 0.55f)),
                center = c), r, c)
        }
        fun place(names: List<String>, ring: Float, offset: Double, via: Boolean) = names.mapIndexed { i, n ->
            var a = offset + i.toDouble() / names.size.coerceAtLeast(1) * 2 * PI
            val b = s.buddies[n]
            if (me != null && b != null) {
                val la1 = Math.toRadians(me.latitude); val la2 = Math.toRadians(b.lat); val dl = Math.toRadians(b.lon - me.longitude)
                a = atan2(sin(dl) * cos(la2), cos(la1) * sin(la2) - sin(la1) * cos(la2) * cos(dl)) - PI / 2
            }
            Triple(n, Offset(c.x + (cos(a) * ring).toFloat(), c.y + (sin(a) * ring).toFloat()), via)
        }
        val blips = place(s.connected, r * 0.55f, -PI / 2, false) + place(s.viaMesh, r * 0.86f, -PI / 3, true)
        blips.forEach { (n, p, via) ->
            val tint = if (n in s.emergencies) Alert else Accent
            drawLine(Brush.linearGradient(listOf(Color.White.copy(alpha = 0.25f), tint.copy(alpha = 0.6f)), c, p), c, p, 1.dp.toPx(),
                pathEffect = if (via) PathEffect.dashPathEffect(floatArrayOf(6f, 8f)) else null)
        }
        blips.forEach { (n, p, via) ->
            val ring = if (n in s.emergencies) Alert else if (via) Color.White.copy(alpha = 0.7f) else Mint
            val rad = (if (via) 15 else 18).dp.toPx()
            drawCircle(ring.copy(alpha = 0.16f + 0.12f * beat), rad * 1.7f, p)
            drawCircle(Brush.linearGradient(avatarColors(n), Offset(p.x - rad, p.y - rad), Offset(p.x + rad, p.y + rad)), rad, p)
            drawCircle(ring, rad, p, style = DrawStroke(1.5.dp.toPx()))
            val (ini, label) = labels[n] ?: return@forEach
            drawText(ini, topLeft = Offset(p.x - ini.size.width / 2f, p.y - ini.size.height / 2f))
            drawText(label, topLeft = Offset(p.x - label.size.width / 2f, p.y + rad + 4.dp.toPx()))
        }
        // You
        drawCircle(Accent.copy(alpha = if (s.live) 0.18f + 0.18f * beat else 0.1f), 40.dp.toPx(), c)
        drawCircle(Brush.verticalGradient(listOf(Color(0xFF333336), Color(0xFF141416)), c.y - 29.dp.toPx(), c.y + 29.dp.toPx()), 29.dp.toPx(), c)
        drawCircle(Color.White.copy(alpha = 0.18f), 29.dp.toPx(), c, style = DrawStroke(1.dp.toPx()))
        drawText(you, topLeft = Offset(c.x - you.size.width / 2f, c.y - you.size.height / 2f))
    }
}

@Composable
internal fun StatCard(value: String, label: String, icon: ImageVector, modifier: Modifier = Modifier) {
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(Card).border(1.dp, Stroke, RoundedCornerShape(18.dp)).padding(14.dp)) {
        Icon(icon, null, tint = Color.White.copy(alpha = 0.45f), modifier = Modifier.size(14.dp))
        Spacer(Modifier.height(6.dp))
        Text(value, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.SemiBold)
        Text(label, color = Color.White.copy(alpha = 0.45f), fontSize = 11.sp, maxLines = 1)
    }
}

@Composable
internal fun QuickAction(icon: ImageVector, label: String, tint: Color = Color.White, filled: Boolean = false,
                         modifier: Modifier = Modifier, onClick: () -> Unit) {
    Column(modifier.clickable(onClick = onClick), horizontalAlignment = Alignment.CenterHorizontally) {
        Box(Modifier.size(58.dp).clip(CircleShape).background(if (filled) tint else Color.White.copy(alpha = 0.07f))
            .border(1.dp, if (filled) Color.Transparent else Stroke, CircleShape), contentAlignment = Alignment.Center) {
            Icon(icon, label, tint = if (filled) Color.White else tint, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.height(8.dp))
        Text(label, color = Color.White.copy(alpha = 0.7f), fontSize = 12.sp)
    }
}
