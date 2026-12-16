internal import ClerkKit
internal import ClerkKitUI
internal import Foundation
internal import NitroModules
internal import Observation
internal import NitroUIRenderer
internal import SwiftUI
internal import UIKit

final class HybridT3Clerk: HybridT3ClerkSpec {
  @MainActor private static var configured = false

  func configure(publishableKey: String) throws -> any Promise<Void> {
    return .async { @MainActor in
      if !Self.configured {
        Clerk.configure(publishableKey: publishableKey)
        Self.configured = true
      }
      let clerk = Clerk.shared
      guard !clerk.isLoaded else { return }

      let (changes, continuation) = AsyncStream<Void>.makeStream(bufferingPolicy: .bufferingNewest(1))
      let timeout = Task {
        try await Task.sleep(for: .seconds(10))
        continuation.finish()
      }
      defer {
        timeout.cancel()
        continuation.finish()
      }

      var iterator = changes.makeAsyncIterator()
      while !withObservationTracking({ clerk.isLoaded }, onChange: { continuation.yield(()) }) {
        guard await iterator.next() != nil else {
          try Task.checkCancellation()
          if !clerk.isLoaded {
            throw RuntimeError("Timed out loading Clerk session.")
          }
          return
        }
      }
    }
  }

  func presentSignIn() throws -> any Promise<Bool> {
    return .async { @MainActor in
      let clerk = try Self.requireClerk()
      if clerk.session != nil { return true }
      guard let presenter = Self.topViewController() else {
        throw RuntimeError("No view controller is available to present sign-in")
      }
      await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
        let controller = AuthHostingController(onDismissed: { continuation.resume() })
        controller.rootView = AnyView(
          AuthView(
            mode: .signInOrUp,
            isDismissible: true,
            onAuthComplete: { [weak controller] in controller?.dismiss(animated: true) }
          )
          .environment(clerk)
          .modifier(T3ClerkThemeModifier())
        )
        controller.modalPresentationStyle = .pageSheet
        presenter.present(controller, animated: true)
      }
      return clerk.session != nil
    }
  }

  func presentAccount(
    connectPage: any HybridViewControllerSpec, onSignedIn: any Callback<(), Void>,
    onSignedOut: any Callback<(), Void>, onDismiss: any Callback<(), Void>
  ) throws {
    guard let page = connectPage as? HybridViewController else {
      throw RuntimeError("presentAccount needs a nitro-ui-renderer ViewController")
    }
    DispatchQueue.main.async {
      MainActor.assumeIsolated {
        guard Self.configured, let presenter = Self.topViewController() else {
          onDismiss.callAndForget(())
          return
        }
        let controller = AuthHostingController(onDismissed: { onDismiss.callAndForget(()) })
        controller.rootView = AnyView(
          AccountSheet(
            connectPage: page.viewController,
            signedIn: Clerk.shared.user != nil,
            onSignedIn: { onSignedIn.callAndForget(()) },
            onSignedOut: { [weak controller] in
              onSignedOut.callAndForget(())
              controller?.dismiss(animated: true)
            }
          )
          .environment(Clerk.shared)
          .modifier(T3ClerkThemeModifier())
        )
        controller.modalPresentationStyle = .pageSheet
        presenter.present(controller, animated: true)
      }
    }
  }

  func getToken(jwtTemplate: String) throws -> any Promise<String?> {
    return .async { @MainActor in
      guard let session = try Self.requireClerk().session else { return nil }
      return try await session.getToken(.init(template: jwtTemplate))
    }
  }

  func getUser() throws -> ClerkUser? {
    return MainActor.assumeIsolated {
      guard Self.configured, let user = Clerk.shared.user else { return nil }
      return ClerkUser(id: user.id, primaryEmail: user.primaryEmailAddress?.emailAddress)
    }
  }

  func signOut() throws -> any Promise<Void> {
    return .async { @MainActor in
      let clerk = try Self.requireClerk()
      // The profile's own Sign out row may have ended the session already.
      if clerk.session == nil { return }
      try await clerk.auth.signOut()
    }
  }

  @MainActor
  private static func requireClerk() throws -> Clerk {
    guard configured else { throw RuntimeError("Clerk is not configured") }
    return Clerk.shared
  }

  @MainActor
  private static func topViewController() -> UIViewController? {
    let window = UIApplication.shared.connectedScenes
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
      .first(where: \.isKeyWindow)
    var top = window?.rootViewController
    while let presented = top?.presentedViewController { top = presented }
    return top
  }
}

/// Reports every way the sheet can close: completion, the dismiss button and swipe-down.
private final class AuthHostingController: UIHostingController<AnyView> {
  private var onDismissed: (() -> Void)?

  init(onDismissed: @escaping () -> Void) {
    self.onDismissed = onDismissed
    super.init(rootView: AnyView(EmptyView()))
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError("init(coder:) is not supported") }

  override func viewDidDisappear(_ animated: Bool) {
    super.viewDidDisappear(animated)
    guard isBeingDismissed || presentingViewController == nil else { return }
    onDismissed?()
    onDismissed = nil
  }
}

/// Sign-in until a session exists, then the profile. Signing out from the profile closes the
/// sheet instead of flashing the sign-in form, like apps/mobile's SettingsAuthRouteScreen.
private struct AccountSheet: SwiftUI.View {
  @Environment(Clerk.self) private var clerk
  @Environment(\.clerkTheme) private var theme
  let connectPage: UIViewController
  let onSignedIn: () -> Void
  let onSignedOut: () -> Void
  @State private var hasBeenSignedIn: Bool

  init(
    connectPage: UIViewController, signedIn: Bool, onSignedIn: @escaping () -> Void,
    onSignedOut: @escaping () -> Void
  ) {
    self.connectPage = connectPage
    self.onSignedIn = onSignedIn
    self.onSignedOut = onSignedOut
    _hasBeenSignedIn = State(initialValue: signedIn)
  }

  var body: some SwiftUI.View {
    Group {
      if hasBeenSignedIn {
        UserProfileView(isDismissible: true)
          .userProfileRows([
            UserProfileCustomRow(
              route: "t3-connect", title: "Nolu Connect", icon: .system(name: "globe"))
          ])
          .userProfileDestination { (_: String) in
            HostedPage(controller: connectPage)
              .background(theme.colors.muted)
              .navigationTitle("Nolu Connect")
              .navigationBarTitleDisplayMode(.inline)
          }
      } else {
        AuthView(
          mode: .signInOrUp, isDismissible: true,
          onAuthComplete: {
            hasBeenSignedIn = true
            onSignedIn()
          })
      }
    }
    .onChange(of: clerk.user?.id) { _, userId in
      if userId == nil, hasBeenSignedIn { onSignedOut() }
    }
  }
}

/// A React root rendered into a view controller, shown as a pushed page; it has one parent at a time.
private struct HostedPage: UIViewControllerRepresentable {
  let controller: UIViewController

  func makeUIViewController(context: Context) -> UIViewController {
    controller.willMove(toParent: nil)
    controller.view.removeFromSuperview()
    controller.removeFromParent()
    return controller
  }

  func updateUIViewController(_ controller: UIViewController, context: Context) {}
}

/// apps/mobile's clerk-theme.json, light and dark.
private struct T3ClerkThemeModifier: ViewModifier {
  @Environment(\.colorScheme) private var colorScheme

  func body(content: Content) -> some SwiftUI.View {
    content.environment(\.clerkTheme, colorScheme == .dark ? Self.dark : Self.light)
  }

  private static func hex(_ value: UInt32) -> SwiftUI.Color {
    SwiftUI.Color(
      red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255,
      blue: Double(value & 0xFF) / 255)
  }

  private static let design = ClerkTheme.Design(borderRadius: 18)

  private static let light = ClerkTheme(
    colors: .init(
      primary: hex(0x7134b8), background: hex(0xfaf8fc), input: hex(0xffffff),
      danger: hex(0xb32940), success: hex(0x136946), warning: hex(0x865000),
      foreground: hex(0x251d30), mutedForeground: hex(0x615769),
      primaryForeground: hex(0xffffff), inputForeground: hex(0x251d30), neutral: hex(0xf1edf6),
      ring: hex(0x7134b8), muted: hex(0xf1edf6), shadow: hex(0x000000), border: hex(0xe2daeb)),
    design: design)

  private static let dark = ClerkTheme(
    colors: .init(
      primary: hex(0xd6b4ff), background: hex(0x18151f), input: hex(0x241e2e),
      danger: hex(0xff96a1), success: hex(0x78dfad), warning: hex(0xffcc6c),
      foreground: hex(0xf7f1ff), mutedForeground: hex(0xc7bcd3),
      primaryForeground: hex(0x321451), inputForeground: hex(0xf7f1ff), neutral: hex(0x100e16),
      ring: hex(0xd6b4ff), muted: hex(0x100e16), shadow: hex(0x000000), border: hex(0x443a51)),
    design: design)
}
