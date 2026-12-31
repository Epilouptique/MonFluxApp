// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Essai réel des sources sur simulateur : ajout par nom ou par lien, lecture, retour à la liste.
import XCTest

final class Lectures: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "fr.dahuconcept.monflux")

  func image(_ nom: String) {
    let i = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    i.name = nom
    i.lifetime = .keepAlways
    add(i)
  }

  func bouton(_ debut: String) -> XCUIElement {
    app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", debut)).firstMatch
  }

  func ajouter(_ ligne: String, _ saisie: String) {
    bouton("Ajouter un compte").tap()
    XCTAssertTrue(bouton(ligne).waitForExistence(timeout: 10), ligne)
    bouton(ligne).tap()
    let champ = app.textFields.firstMatch
    XCTAssertTrue(champ.waitForExistence(timeout: 5), "champ \(ligne)")
    champ.tap()
    sleep(2)
    // Lettre à lettre : tapée d'un bloc, la saisie va plus vite que React Native et se perd.
    for c in saisie { champ.typeText(String(c)) }
    sleep(1)
    let valide = app.buttons.matching(NSPredicate(format: "label == 'Ajouter'")).firstMatch
    if valide.exists { valide.tap() } else { champ.typeText("\n") }
    // La fenêtre d'ajout se ferme quand la source est trouvée. On guette son bouton « Fermer », pas
    // la ligne : le compte bsky.app s'appelle « Bluesky », comme elle, et reste dans la liste.
    let ferme = expectation(for: NSPredicate(format: "exists == false"), evaluatedWith: bouton("Fermer"))
    if XCTWaiter().wait(for: [ferme], timeout: 40) != .completed {
      image("echec-ajout-\(ligne)")
      XCTFail("Ajout sans suite : \(ligne)")
      if bouton("Fermer").exists { bouton("Fermer").tap() }
    }
    sleep(1)
  }

  /// Ouvre une vidéo de « À regarder », la photographie, puis attend le retour à la liste.
  func lire(_ source: String, fin: Int) {
    let v = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", ", \(source), ")).firstMatch
    guard v.waitForExistence(timeout: 10) else { image("absente-\(source)"); return XCTFail("Absente : \(source)") }
    v.tap()
    sleep(8)
    image("lecture-\(source)-debut")
    if source == "Dailymotion" {
      // Consentement : on refuse, comme le ferait un utilisateur prudent.
      let refus = app.webViews.descendants(matching: .any)
        .matching(NSPredicate(format: "label CONTAINS[c] 'sans accepter' OR label CONTAINS[c] 'without accepting'")).firstMatch
      if refus.exists { refus.tap(); sleep(8); image("lecture-\(source)-apres-consentement") }
    }
    let liste = bouton("Ajouter un compte")
    let revenu = liste.waitForExistence(timeout: TimeInterval(fin))
    image("lecture-\(source)-fin")
    XCTAssertTrue(revenu, "Pas de retour à la liste : \(source)")
    if !revenu {
      app.terminate(); app.launch(); sleep(5)
      bouton("À regarder").tap()
    }
    sleep(2)
  }

  /// Le bouton du plein écran garde la vidéo ouverte, en petit, sans revenir au plein écran.
  func reduire(_ source: String) {
    let v = app.buttons.matching(NSPredicate(format: "label CONTAINS %@", ", \(source), ")).firstMatch
    guard v.waitForExistence(timeout: 10) else { return XCTFail("Absente : \(source)") }
    v.tap()
    guard bouton("Réduire").waitForExistence(timeout: 40) else { image("reduit-echec"); return XCTFail("Pas de plein écran") }
    bouton("Réduire").tap()
    sleep(2); image("reduit")
    XCTAssertTrue(bouton("Partager").exists, "Actions absentes en mode réduit")
    sleep(6); image("reduit-apres")
    XCTAssertTrue(bouton("Plein écran").exists, "Le mode réduit n'a pas tenu")
    // En petit, plus de bouton sur le lecteur : la flèche de l'en-tête.
    app.navigationBars.buttons.firstMatch.tap()
    sleep(2)
  }

  func testLectures() {
    continueAfterFailure = true
    app.launchArguments = ["-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
    app.launch()
    sleep(12)
    ajouter("Mastodon", "ChaosHof@graz.social")
    ajouter("Bluesky", "bsky.app")
    ajouter("Internet Archive", "prelinger")
    image("abonnements")
    ajouter("Lien ou flux RSS", "https://graz.social/@ChaosHof/117836167327974975")
    ajouter("Lien ou flux RSS", "https://bsky.app/profile/bsky.app/post/3n4pwhcnzok2b")
    ajouter("Lien ou flux RSS", "https://archive.org/details/Orphaned1950")
    ajouter("Lien ou flux RSS", "https://www.dailymotion.com/video/xc1q3vm")
    image("a-regarder")
    reduire("Internet Archive")
    lire("Mastodon", fin: 40)
    lire("Bluesky", fin: 40)
    lire("Internet Archive", fin: 70)
    lire("Dailymotion", fin: 130)
    image("a-regarder-apres")
  }
}
