import XCTest
final class PiggyUITests: XCTestCase {
 func testCoffeeUnavailableUI() throws {
  continueAfterFailure=false
  let app=XCUIApplication();app.launch()
  XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15));app.buttons["家長"].tap()
  let taskTab=app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "任務管理")).firstMatch
  taskTab.tap()
  let title=app.staticTexts["請作者喝一杯咖啡"]
  for _ in 0..<5 {if title.isHittable {break};app.swipeUp()}
  XCTAssertTrue(title.exists)
  let buy=app.buttons["等待商店價格"]
  XCTAssertTrue(buy.waitForExistence(timeout:10));XCTAssertFalse(buy.isEnabled)
  let shot=XCTAttachment(screenshot:app.screenshot());shot.name="coffee-native-price-unavailable";shot.lifetime = .keepAlways;add(shot)
 }

 func testPolicyAndSupport() throws {
  continueAfterFailure=false
  let app=XCUIApplication();app.launch()
  XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15));app.buttons["家長"].tap()
  app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "備份與搬家")).firstMatch.tap()
  for _ in 0..<5 { if app.links["隱私政策"].isHittable { break }; app.swipeUp() }
  XCTAssertTrue(app.links["隱私政策"].isHittable)
  app.links["隱私政策"].tap()
  XCTAssertTrue(app.staticTexts["本機帳本與資料用途"].waitForExistence(timeout:10))
  XCTAssertTrue(app.links["hankhuang0516@gmail.com"].exists)
  app.links["返回錢錢長大了"].tap()
  XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:10));app.buttons["家長"].tap()
  app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "備份與搬家")).firstMatch.tap()
  for _ in 0..<5 { if app.links["聯絡與支援"].isHittable { break }; app.swipeUp() }
  XCTAssertTrue(app.links["聯絡與支援"].isHittable)
  app.links["聯絡與支援"].tap()
  XCTAssertTrue(app.staticTexts["聯絡時提供什麼"].waitForExistence(timeout:10))
  app.links["返回錢錢長大了"].tap()
  XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:10))
 }
 func testLauncherIcon() throws {
  continueAfterFailure=false
  let app=XCUIApplication();app.launch()
  XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15))
  XCUIDevice.shared.press(.home)
  let spring=XCUIApplication(bundleIdentifier:"com.apple.springboard")
  let icon=spring.icons["錢錢長大了"]
  for _ in 0..<5 {if icon.exists {break};spring.swipeLeft()}
  XCTAssertTrue(icon.waitForExistence(timeout:5))
  let a=XCTAttachment(screenshot:spring.screenshot());a.name="installed-h-icon";a.lifetime = .keepAlways;add(a)
  icon.tap();XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:10))
 }
 func testNativeTaskFlow() throws {
  continueAfterFailure = false
  let app = XCUIApplication();app.launch()
  XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15));app.buttons["家長"].tap()
  print("PIGGY HIERARCHY "+app.debugDescription)
  let tab=app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "任務管理")).firstMatch
  XCTAssertTrue(tab.waitForExistence(timeout:5));tab.tap()
  app.buttons["新增任務"].tap()
  let name=app.textFields.matching(NSPredicate(format:"placeholderValue == %@", "例如：幫忙整理書櫃")).firstMatch
  XCTAssertTrue(name.waitForExistence(timeout:5));name.tap();name.typeText("iOS UI task")
  let reward=app.textFields.matching(NSPredicate(format:"placeholderValue == %@", "例如：20")).firstMatch
  reward.tap();reward.typeText("11")
  let toggle=app.switches.matching(NSPredicate(format:"label CONTAINS %@", "不限完成次數")).firstMatch
  print("PIGGY EDITOR "+app.debugDescription)
  XCTAssertTrue(toggle.exists);toggle.tap()
  app.buttons["儲存任務"].tap()
  XCTAssertTrue(app.staticTexts["iOS UI task"].waitForExistence(timeout:5))
  app.terminate();app.launch();app.buttons["家長"].tap();tab.tap()
  XCTAssertTrue(app.staticTexts["iOS UI task"].waitForExistence(timeout:5))
  let shot=XCTAttachment(screenshot:app.screenshot());shot.name="native-input-persisted";shot.lifetime = .keepAlways;add(shot)
 }

 func testPickerCancel() throws {
  continueAfterFailure=false
  let app=XCUIApplication();app.launch();XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15));app.buttons["家長"].tap()
  app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "備份與搬家")).firstMatch.tap()
  app.buttons["匯入備份"].tap()
  print("IMPORT SOURCE MENU "+app.debugDescription)
  let chooseFile=app.buttons.matching(NSPredicate(format:"label CONTAINS '選擇檔案' OR label CONTAINS 'Choose File' OR label == '瀏覽'")).firstMatch
  if chooseFile.waitForExistence(timeout:3) {chooseFile.tap()}
  let cancel=app.buttons.matching(NSPredicate(format:"label == 'Cancel' OR label == '取消'")).firstMatch
  XCTAssertTrue(cancel.waitForExistence(timeout:15));print("IMPORT PICKER SETTLED "+app.debugDescription)
  let a=XCTAttachment(screenshot:app.screenshot());a.name="import-picker";a.lifetime = .keepAlways;add(a)
  cancel.tap();XCTAssertTrue(app.buttons["匯入備份"].waitForExistence(timeout:5))
 }
 func testShareCancel() throws {
  continueAfterFailure=false
  let app=XCUIApplication();app.launch();XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15));app.buttons["家長"].tap()
  app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "備份與搬家")).firstMatch.tap()
  app.buttons["匯出完整備份"].tap();XCTAssertTrue(app.buttons["選擇保存位置"].waitForExistence(timeout:10));app.buttons["選擇保存位置"].tap()
  XCTAssertTrue(app.cells["儲存到檔案"].waitForExistence(timeout:20))
  let a=XCTAttachment(screenshot:app.screenshot());a.name="share-settled";a.lifetime = .keepAlways;add(a)
  app.otherElements["PopoverDismissRegion"].coordinate(withNormalizedOffset:CGVector(dx:0.5,dy:0.1)).tap()
  XCTAssertTrue(app.buttons["關閉視窗"].waitForExistence(timeout:5));app.buttons["關閉視窗"].tap()
  XCTAssertTrue(app.buttons["匯出完整備份"].exists)
 }

 func testSaveAndReimport() throws {
  continueAfterFailure=false
  let app=XCUIApplication();app.launch();XCTAssertTrue(app.buttons["家長"].waitForExistence(timeout:15));app.buttons["家長"].tap()
  app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "備份與搬家")).firstMatch.tap()
  app.buttons["匯出完整備份"].tap();XCTAssertTrue(app.buttons["選擇保存位置"].waitForExistence(timeout:10));app.buttons["選擇保存位置"].tap()
  XCTAssertTrue(app.cells["儲存到檔案"].waitForExistence(timeout:20));app.cells["儲存到檔案"].tap()
  let filename=app.textFields["DOCPicker.filenameTextField"]
  XCTAssertTrue(filename.waitForExistence(timeout:20));let name=filename.value as? String ?? ""
  XCTAssertTrue(name.hasPrefix("piggy-backup-"));print("ROUNDTRIP FILENAME "+name)
  let save=app.buttons["儲存"];XCTAssertTrue(save.waitForExistence(timeout:20));save.tap()
  XCTAssertTrue(app.buttons["關閉視窗"].waitForExistence(timeout:10));app.buttons["關閉視窗"].tap()
  app.buttons["匯入備份"].tap();let choose=app.buttons["選擇檔案"];if choose.waitForExistence(timeout:3){choose.tap()}
  let prefix=String(name.prefix(28))
  let file=app.cells.matching(NSPredicate(format:"label CONTAINS %@",prefix)).firstMatch
  if !file.waitForExistence(timeout:5) {
   let browse=app.buttons["瀏覽"];XCTAssertTrue(browse.waitForExistence(timeout:10));browse.tap()
   let local=app.descendants(matching:.any).matching(NSPredicate(format:"label == %@", "我的iPhone")).firstMatch
   if local.exists {local.tap()}
  }
  print("ROUNDTRIP FILE PICKER "+app.debugDescription)
  XCTAssertTrue(file.waitForExistence(timeout:10));file.tap()
  XCTAssertTrue(app.buttons["確認取代並還原"].waitForExistence(timeout:10));app.buttons["確認取代並還原"].tap()
  XCTAssertTrue(app.buttons["存錢"].waitForExistence(timeout:10))
  let shot=XCTAttachment(screenshot:app.screenshot());shot.name="files-roundtrip-restored";shot.lifetime = .keepAlways;add(shot)
 }
}
