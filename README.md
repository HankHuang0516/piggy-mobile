# 錢錢長大了

給孩子用的存錢筒 App：記錄存錢、願望與任務，看著小豬慢慢長大。資料只存在手機裡，可以自己匯出備份。

- 版本：5.3.2（build 4）
- 技術：網頁程式（`web/`）用 Capacitor 8 包成 Android 與 iPhone App
- App 代號：`com.hankhuang.piggygrowth`

## 自己建置

```bash
npm ci
npm test
npm run sync
```

`npm run sync` 會產生 `www/`，並複製到 `android/` 和 `ios/`。之後用 Android Studio 或 Xcode 開啟。

簽章金鑰、憑證和建置產物不在這個專案裡，上架要用自己的。`tests/` 裡的 Android 測試要先裝 adb，路徑不同時設環境變數 `ADB`。

## 授權

原始碼公開保存供閱讀，目前沒有附開放原始碼授權。

## 發版前必跑

網頁版和 App 功能要同步。發版前跑：

```
npm test
npm run check:web
```

`check:web` 會讀線上網頁版，比對計算規則、備份格式、資料庫和畫面欄位。不一樣就列出來並失敗：先補齊，或確認另一邊的更新已排好再發版。

### 上內部測試之後

1. Play 後台「內部測試 → 測試人員」頁，勾選**所有**測試清單，儲存後重新整理讀回。
2. 用各個測試帳號打開測試連結，確認看得到邀請頁。

API 看不到測試清單，所以版本讀回正常不代表完成。清單裡的信箱不要截圖或寫進任何紀錄。
