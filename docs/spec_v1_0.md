# routine-strip (やることストリップ) 仕様書 v1_0
## ゴール
きがえ→はみがき…と順番のカードを上から順にチェックする、時刻なしの手順表Chrome拡張。身支度・ルーティンの自立支援。
## 絶対制約
外部API・通信なし/chrome.storage.localのみ/権限storageのみ/MV3・TS・Vite/UIはpopup内で完結。医療・診断をうたわない。
## 機能
ルーティン(あさ/よる等)を複数CRUD/各ルーティン内カード(絵文字+ことば)CRUD+並べ替え/上から順にチェック→全完了で演出/チェックは当日リセット(順番定義は保持)/プリセット内蔵/保護者・子供モードを簡易PINで保護/起動時復元/i18n ja-en/無料はルーティン1つ、Premium($3買い切り7日トライアル)で無制限+カード差し替え。
## 完了条件
npm run build成功・dist生成・_locales ja/en・icons16/48/128・release/routine-strip.zip生成。
