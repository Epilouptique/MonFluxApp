// Mon Flux - Hugo Vial-Jaime / Dahu-Concept - licence MIT, voir LICENSE
// Captures de magasin sur simulateur, et ce que VoiceOver lit de chaque écran.
import XCTest

final class Captures: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "fr.dahuconcept.monflux")

  func noter(_ nom: String) {
    sleep(4)
    let image = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    image.name = nom
    image.lifetime = .keepAlways
    add(image)
    var texte = ""
    try? app.performAccessibilityAudit { p in
      texte += "AUDIT \(p.compactDescription) | \(p.element?.label ?? "?") | \(p.element?.frame ?? .zero)\n"
      return true
    }
    let arbre = XCTAttachment(string: texte + app.debugDescription)
    arbre.name = nom + "-arbre"
    arbre.lifetime = .keepAlways
    add(arbre)
  }

  func toucher(_ libelle: String) {
    let p = NSPredicate(format: "label == %@ OR label BEGINSWITH %@", libelle, libelle + ",")
    let tous = app.descendants(matching: .any).matching(p)
    _ = tous.firstMatch.waitForExistence(timeout: 10)
    if let e = tous.allElementsBoundByIndex.last(where: { $0.isHittable }) { e.tap() } else { XCTFail("Introuvable : \(libelle)") }
  }

  func testCaptures() {
    continueAfterFailure = true
    app.launchArguments = ["-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
    app.launch()
    sleep(15)
    noter("flux")
    toucher("Les Shorts"); noter("shorts")
    toucher("À regarder"); noter("aregarder")
    toucher("Mes abonnements"); noter("chaines")
    toucher("Ajouter un compte"); noter("ajouter")
    toucher("Fermer")
    toucher("Mon Flux")
    toucher("À revoir"); noter("revoir")
    toucher("Trier et filtrer"); noter("filtre")
    toucher("Dailymotion"); toucher("Plus anciennes"); noter("filtre-actif")
    toucher("Dailymotion"); toucher("Plus récentes"); toucher("Fermer")
    toucher("Les Shorts")
    toucher("Réglages"); noter("reglages")
    app.switches["Affichage liste"].firstMatch.tap(); noter("reglages-flux")
    toucher("Fermer"); toucher("Mon Flux"); noter("affichage-flux")
    app.swipeUp(); noter("affichage-flux-suite")
    toucher("Les Shorts"); noter("affichage-flux-shorts")
    toucher("Réglages"); app.switches["Affichage liste"].firstMatch.tap()
    // Le réglage retire l'onglet où l'on se trouve : on doit revenir au flux.
    app.switches["Shorts mélangés"].firstMatch.tap(); noter("reglages-melanges")
    toucher("Fermer"); noter("flux-melange")
    XCTAssertTrue(app.staticTexts["Mon Flux"].firstMatch.exists, "Pas revenu au flux")
    XCTAssertFalse(app.buttons["Les Shorts"].firstMatch.isHittable, "L'onglet Shorts est resté")
  }
}
