import Foundation
import Capacitor
import StoreKit
import CryptoKit

class PiggyBridgeViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(CoffeePlugin()) }
}

@objc(CoffeePlugin)
public class CoffeePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "CoffeePlugin"
    public let jsName = "PiggyCoffee"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "product", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reconcile", returnType: CAPPluginReturnPromise)
    ]
    private let productID = "com.hankhuang.piggygrowth.coffee"
    private var updates: Task<Void, Never>?
    private var busy = false
    private var processing = Set<UInt64>()
    private var pending = false
    public override func load() {
        updates = Task { @MainActor [weak self] in
            for await result in Transaction.updates { await self?.process(result) }
        }
    }
    deinit { updates?.cancel() }
    @MainActor private func emit(_ status: String) {
        notifyListeners("state", data: ["status": status])
    }
    @MainActor private func process(_ result: VerificationResult<Transaction>) async {
        guard case .verified(let tx) = result, tx.productID == productID,
              tx.productType == .consumable, tx.revocationDate == nil else {
            emit("failed"); return
        }
        guard processing.insert(tx.id).inserted else { return }
        defer { processing.remove(tx.id) }
        pending = false
        let digest = SHA256.hash(data: Data(String(tx.id).utf8)).map { String(format:"%02x",$0) }.joined()
        do {
            let root = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true).appendingPathComponent("CoffeeTransactions", isDirectory: true)
            try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
            let receipt = root.appendingPathComponent(digest)
            let first = !FileManager.default.fileExists(atPath: receipt.path)
            // Persist before notifying or finishing. A replay can finish safely without showing success twice.
            if first { try Data("processed".utf8).write(to: receipt, options: .atomic) }
            await tx.finish()
            if first { emit("success") }
        } catch { emit("processing") }
    }
    @objc func product(_ call: CAPPluginCall) {
        Task { @MainActor in
            do {
                guard AppStore.canMakePayments,
                      let item = try await Product.products(for: [productID]).first,
                      item.type == .consumable else { call.resolve(["status":"unavailable"]); return }
                call.resolve(["status":"ready", "price":item.displayPrice, "productId":item.id])
            } catch { call.resolve(["status":"unavailable"]) }
        }
    }
    @objc func purchase(_ call: CAPPluginCall) {
        Task { @MainActor in
            guard !busy && !pending else { call.resolve(["status":pending ? "pending":"busy"]); return }
            busy = true
            defer { busy = false }
            do {
                guard AppStore.canMakePayments,
                      let item = try await Product.products(for: [productID]).first,
                      item.type == .consumable else { call.resolve(["status":"unavailable"]); return }
                // Recheck the displayed price; never launch with a changed quote.
                guard call.getString("price") == item.displayPrice else { call.resolve(["status":"priceChanged"]); return }
                switch try await item.purchase() {
                case .success(let tx): await process(tx); call.resolve(["status":"completed"])
                case .userCancelled: call.resolve(["status":"cancelled"])
                case .pending: pending = true; call.resolve(["status":"pending"])
                @unknown default: call.resolve(["status":"failed"])
                }
            } catch { call.resolve(["status":"failed"]) }
        }
    }
    @objc func reconcile(_ call: CAPPluginCall) {
        Task { @MainActor in
            for await tx in Transaction.unfinished { await process(tx) }
            call.resolve(["status":pending ? "pending":"idle"])
        }
    }
}
