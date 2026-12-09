import SwiftUI

enum NoBarsTheme {
    static let accent      = Color(red: 0.48, green: 0.38, blue: 1.00)
    static let alert       = Color(red: 1.00, green: 0.27, blue: 0.33)
    static let accentDeep  = Color(red: 0.33, green: 0.22, blue: 0.90)
    /// "Connected" green, softer than system green on black.
    static let mint        = Color(red: 0.25, green: 0.88, blue: 0.62)

    static let brandGradient = LinearGradient(
        colors: [accent, accentDeep],
        startPoint: .topLeading, endPoint: .bottomTrailing
    )

    static let immersiveGradient = LinearGradient(
        colors: [Color(red: 0.10, green: 0.07, blue: 0.22),
                 Color(red: 0.20, green: 0.12, blue: 0.42),
                 accent],
        startPoint: .top, endPoint: .bottom
    )

    static let screenGradient = LinearGradient(
        colors: [Color(red: 0.035, green: 0.035, blue: 0.06),
                 Color(red: 0.015, green: 0.015, blue: 0.025)],
        startPoint: .top, endPoint: .bottom
    )
}

/// Near-black with a soft aurora of the accent at the top: the app's backdrop.
struct NoBarsBackdrop: View {
    var body: some View {
        ZStack {
            NoBarsTheme.screenGradient
            RadialGradient(colors: [NoBarsTheme.accent.opacity(0.28), .clear], center: .init(x: 0.2, y: -0.05), startRadius: 0, endRadius: 420)
            RadialGradient(colors: [NoBarsTheme.mint.opacity(0.10), .clear], center: .init(x: 0.95, y: 0.05), startRadius: 0, endRadius: 360)
        }
        .ignoresSafeArea()
    }
}

extension View {
    func glassCard(padding: CGFloat = 16) -> some View {
        self
            .padding(padding)
            .background(.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 22, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(
                LinearGradient(colors: [.white.opacity(0.14), .white.opacity(0.04)], startPoint: .top, endPoint: .bottom), lineWidth: 1))
    }

    func noBarsBackground() -> some View {
        self.background(NoBarsBackdrop())
    }
}

struct NoBarsButtonStyle: ButtonStyle {
    var tint: LinearGradient = NoBarsTheme.brandGradient
    var foreground: Color = .white

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(foreground)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 16)
            .background(tint, in: RoundedRectangle(cornerRadius: 16))
            .opacity(configuration.isPressed ? 0.85 : 1)
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}
