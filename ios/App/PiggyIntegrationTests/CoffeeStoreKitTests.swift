import XCTest
import WebKit
import StoreKitTest

final class CoffeeStoreKitTests: XCTestCase {
 @MainActor func webView() async throws -> WKWebView {
  func find(_ v:UIView)->WKWebView? {if let w=v as? WKWebView{return w};for sub in v.subviews{if let w=find(sub){return w}};return nil}
  for _ in 0..<100 {
   for scene in UIApplication.shared.connectedScenes {if let s=scene as? UIWindowScene {for w in s.windows{if let v=find(w){return v}}}}
   try await Task.sleep(nanoseconds:100_000_000)
  };throw NSError(domain:"NoWebView",code:1)
 }
 @MainActor func testCoffeeRealStoreKitLocalTransactions() async throws {
  let session=try SKTestSession(configurationFileNamed:"Coffee")
  session.resetToDefaultState();session.clearTransactions();session.disableDialogs=true
  // SKTestSession restarts transaction IDs after clearTransactions. Reset only
  // this development app's synthetic receipt fixture, never a release ledger.
  XCTAssertEqual(Bundle.main.bundleIdentifier, "com.hankhuang.piggygrowth.dev")
  guard Bundle.main.bundleIdentifier == "com.hankhuang.piggygrowth.dev" else { return XCTFail("Development test host required") }
  let receipts = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("CoffeeTransactions")
  if FileManager.default.fileExists(atPath: receipts.path) { try FileManager.default.removeItem(at: receipts) }
  let w=try await webView();try await Task.sleep(nanoseconds:2_000_000_000)
  let setup="""
  const p=Capacitor.Plugins.PiggyCoffee;
  window.coffeeTestEvents=[];
  await p.addListener('state',e=>window.coffeeTestEvents.push(e.status));
  const info=await p.product();
  window.coffeeTestPrice=info.price;
  return info;
  """
  let info=try await w.callAsyncJavaScript(setup,arguments:[:],in:nil,contentWorld:.page) as? [String:Any]
  XCTAssertEqual(info?["status"] as? String,"ready");XCTAssertFalse((info?["price"] as? String ?? "").isEmpty)
  let result=try await w.callAsyncJavaScript("return await Capacitor.Plugins.PiggyCoffee.purchase({price:coffeeTestPrice})",arguments:[:],in:nil,contentWorld:.page) as? [String:Any]
  XCTAssertEqual(result?["status"] as? String,"completed")
  try await Task.sleep(nanoseconds:500_000_000)
  let count1 = try await w.evaluateJavaScript("coffeeTestEvents.filter(s=>s==='success').length") as? Int
  XCTAssertEqual(count1,1)
  _=try await w.callAsyncJavaScript("return await Capacitor.Plugins.PiggyCoffee.reconcile()",arguments:[:],in:nil,contentWorld:.page)
  let count2 = try await w.evaluateJavaScript("coffeeTestEvents.filter(s=>s==='success').length") as? Int
  XCTAssertEqual(count2,1)
  _=try await w.callAsyncJavaScript("return await Capacitor.Plugins.PiggyCoffee.purchase({price:coffeeTestPrice})",arguments:[:],in:nil,contentWorld:.page)
  let count3 = try await w.evaluateJavaScript("coffeeTestEvents.filter(s=>s==='success').length") as? Int
  XCTAssertEqual(count3,2)
  XCTAssertEqual(session.allTransactions().count,2)
  session.failTransactionsEnabled=true
  let failed=try await w.callAsyncJavaScript("return await Capacitor.Plugins.PiggyCoffee.purchase({price:coffeeTestPrice})",arguments:[:],in:nil,contentWorld:.page) as? [String:Any]
  XCTAssertEqual(failed?["status"] as? String,"failed")
  let count4 = try await w.evaluateJavaScript("coffeeTestEvents.filter(s=>s==='success').length") as? Int
  XCTAssertEqual(count4,2)
  session.failTransactionsEnabled=false
  session.askToBuyEnabled=true
  let pending=try await w.callAsyncJavaScript("return await Capacitor.Plugins.PiggyCoffee.purchase({price:coffeeTestPrice})",arguments:[:],in:nil,contentWorld:.page) as? [String:Any]
  XCTAssertEqual(pending?["status"] as? String,"pending")
  let count5 = try await w.evaluateJavaScript("coffeeTestEvents.filter(s=>s==='success').length") as? Int
  XCTAssertEqual(count5,2)
  if let transaction=session.allTransactions().last {try session.approveAskToBuyTransaction(identifier:transaction.identifier)}
  try await Task.sleep(nanoseconds:1_000_000_000)
  let count6 = try await w.evaluateJavaScript("coffeeTestEvents.filter(s=>s==='success').length") as? Int
  XCTAssertEqual(count6,3)
  let attachment=XCTAttachment(string:"Local StoreKit test (not App Store sandbox): price, purchase, finish/reconcile, repeat purchase, failure, Ask to Buy pending/approval passed; no real charge.")
  attachment.lifetime = .keepAlways;add(attachment)
 }
}
