import XCTest
import WebKit
final class PiggyIntegrationTests: XCTestCase {
 @MainActor func testBundledAudioDecodesInWKWebView() async throws {
  let w = try await webView()
  var pageReady = false
  for _ in 0..<100 {
   pageReady = (try? await w.evaluateJavaScript("document.readyState === 'complete' && location.protocol === 'capacitor:' && !!window.PiggyDB")) as? Bool == true
   if pageReady { break }
   try await Task.sleep(nanoseconds: 100_000_000)
  }
  guard pageReady else { return XCTFail("Bundled app page did not become ready") }
  let script = """
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!Context) throw Error('OfflineAudioContext unavailable');
  const context = new Context(1, 48000, 48000);
  const results = [];
  for (const name of ['deposit', 'task']) {
    const response = await fetch('audio/' + name + '.wav');
    const bundled = response.status === 0 && response.url === new URL('audio/' + name + '.wav', location.href).href;
    if (!response.ok && !bundled) throw Error('Missing bundled audio: ' + name + '; status=' + response.status + '; url=' + response.url);
    const audio = await context.decodeAudioData(await response.arrayBuffer());
    let energy = 0, peak = 0, samples = 0;
    for (let channel = 0; channel < audio.numberOfChannels; channel++) {
      for (const sample of audio.getChannelData(channel)) {
        if (!Number.isFinite(sample)) throw Error('Non-finite audio sample');
        energy += sample * sample; peak = Math.max(peak, Math.abs(sample)); samples++;
      }
    }
    results.push({name, responseStatus: response.status, responseURL: response.url, duration: audio.duration, sampleRate: audio.sampleRate,
      channels: audio.numberOfChannels, rms: Math.sqrt(energy / samples), peak});
  }
  return results;
  """
  let results = try await w.callAsyncJavaScript(script, arguments: [:], in: nil, contentWorld: .page) as? [[String: Any]]
  XCTAssertEqual(results?.count, 2)
  for result in results ?? [] {
   XCTAssertGreaterThan(result["duration"] as? Double ?? 0, 0.1)
   XCTAssertLessThan(result["duration"] as? Double ?? 100, 5)
   XCTAssertGreaterThan(result["rms"] as? Double ?? 0, 0.001)
   XCTAssertGreaterThan(result["peak"] as? Double ?? 0, 0.01)
   XCTAssertLessThanOrEqual(result["peak"] as? Double ?? 100, 1.0)
  }
  let data = try JSONSerialization.data(withJSONObject: results ?? [], options: [.prettyPrinted, .sortedKeys])
  let attachment = XCTAttachment(data: data, uniformTypeIdentifier: "public.json")
  attachment.name = "ios-wkwebview-audio-decode"
  attachment.lifetime = .keepAlways
  add(attachment)
 }
 @MainActor func webView() async throws -> WKWebView {
  func find(_ v:UIView)->WKWebView? {if let w=v as? WKWebView{return w};for sub in v.subviews{if let w=find(sub){return w}};return nil}
  for _ in 0..<100 {
   for scene in UIApplication.shared.connectedScenes {if let s=scene as? UIWindowScene {for w in s.windows{if let v=find(w){return v}}}}
   try await Task.sleep(nanoseconds:100_000_000)
  };throw NSError(domain:"NoWebView",code:1)
 }
 @MainActor func test01MigrationAndTaskScenarios() async throws {
  let w=try await webView(),b=Bundle(for:Self.self)
  try await Task.sleep(nanoseconds:3_000_000_000)
  let script=try String(contentsOf:b.url(forResource:"native_scenarios",withExtension:"js")!)
  let fixtures=try ["from-5.2.0.piggy","from-5.2.1.piggy"].map{try String(contentsOf:b.url(forResource:$0,withExtension:"json")!)}
  let result=try await w.callAsyncJavaScript(script,arguments:["fixtures":fixtures],in:nil,contentWorld:.page)
  let data=try JSONSerialization.data(withJSONObject:result!,options:[.prettyPrinted,.sortedKeys]);let a=XCTAttachment(data:data,uniformTypeIdentifier:"public.json");a.name="ios-native-results";a.lifetime = .keepAlways;add(a)
  XCTAssertNotNil((result as? [String:Any])?["checks"])
 }
 @MainActor func test02ReloadPersistence() async throws {
  let w=try await webView();w.reload();try await Task.sleep(nanoseconds:2_000_000_000)
  let result=try await w.callAsyncJavaScript("return JSON.stringify(await PiggyDB.get('app','state'))===localStorage.getItem('native-test-expected')",arguments:[:],in:nil,contentWorld:.page)
  XCTAssertEqual(result as? Bool,true)
 }
 @MainActor func test03NativeFilesystem() async throws {
  let w=try await webView();try await Task.sleep(nanoseconds:2_000_000_000)
  let result=try await w.callAsyncJavaScript("return await Promise.race([Capacitor.Plugins.Filesystem.writeFile({path:'piggy-exports/test-native.txt',data:'synthetic',directory:'CACHE',encoding:'utf8',recursive:true}),new Promise((_,r)=>setTimeout(()=>r(Error('Filesystem timeout')),8000))])",arguments:[:],in:nil,contentWorld:.page)
  print("FILESYSTEM RESULT",result as Any);XCTAssertNotNil(result)
 }
 @MainActor func test04SharePresentation() async throws {
  let w=try await webView();try await Task.sleep(nanoseconds:2_000_000_000)
  _=try await w.evaluateJavaScript("window.nativeShareResult='pending';PiggyNative.shareBackup('synthetic','piggy-backup-test.json').then(()=>window.nativeShareResult='done').catch(e=>window.nativeShareResult=String(e));true")
  try await Task.sleep(nanoseconds:4_000_000_000)
  print("SHARE STATUS",try await w.evaluateJavaScript("window.nativeShareResult") as Any)
  var found=false
  for scene in UIApplication.shared.connectedScenes {if let s=scene as? UIWindowScene {for window in s.windows {
   var c=window.rootViewController
   while let v=c {print("PRESENTED CONTROLLER",String(describing:type(of:v)));if v is UIActivityViewController {found=true;v.dismiss(animated:false)};c=v.presentedViewController}
  }}}
  XCTAssertTrue(found,"Share should present system activity controller")
 }
 @MainActor func test06RoundTripData() async throws {
  let w=try await webView();try await Task.sleep(nanoseconds:2_000_000_000)
  let result=try await w.callAsyncJavaScript("const expected=JSON.parse(localStorage.getItem('native-test-expected'));const actual=await PiggyDB.get('app','state');const photo=(await PiggyDB.allMedia())['fixture-photo'];return JSON.stringify(actual.piggies)===JSON.stringify(expected.piggies)&&JSON.stringify(actual.preferences)===JSON.stringify(expected.preferences)&&photo.size>0",arguments:[:],in:nil,contentWorld:.page)
  XCTAssertEqual(result as? Bool,true,"Files roundtrip must preserve ledger/tasks/stickers/preferences/photo")
 }
}
