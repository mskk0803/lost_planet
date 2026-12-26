# 開発タスクリスト

## Phase 1: 環境構築とフロントエンドMVP（ローカル完結で遊べる状態）
- [x] モノレポ構成の作成（`/frontend` に Vite + React + TS、`/docs` に設計書を配置）
- [x] Canvasゲームループの基盤実装（深い青紫の夜空背景＋うっすらしたアナログ粒状ノイズ）
- [x] プレイヤー（小さな岩）の慣性移動（Pointer Eventsによるドラッグ操作）
- [x] 漂流デブリのスポーン処理（同時出現5〜7個、全20種の仮ドット絵プレースホルダー描画）
- [x] 吸着ロジック（「しゅぽん！」のアニメーション、岩からニョキッと突き出す角度・距離計算）
- [x] はがすロジック（くっついたパーツをドラッグで宇宙の彼方へ弾き飛ばす）
- [x] ゲームモード実装（タイトル画面での選択：60秒モード／無限漂流モード＋途中完成ボタン）
- [x] 完成・鑑賞モーダル（自転アニメーション、惑星名の入力、PNG画像ダウンロード）
- [x] 仮の図鑑画面（全20種のシルエット表示・発見済みフラグを一旦 `localStorage` で管理）

## Phase 2: バックエンド（Rails API + Neon）とデータ連携
- [ ] `/backend` に Ruby on Rails APIモードを構築し、Neon（PostgreSQL）へ接続
- [ ] CORS設定（`rack-cors`）とJWT認証基盤の実装
- [ ] DBマイグレーション作成（`users`, `parts`, `user_parts`, `planets`）
- [ ] 全20種パーツマスタの `db/seeds.rb` 作成・投入
- [ ] 認証API実装（`POST /auth/signup`, `login`, `guest`, `GET /auth/me`）
- [ ] 図鑑API実装（`GET /parts`, `POST /user_parts`, `GET /share/dex/:share_id`）
- [ ] 惑星保存・共有API実装（`GET/POST /planets`, `DELETE /planets/:id`, `GET /share/planets/:share_id`）
- [ ] フロントエンドの保存先を `localStorage` から Rails API へ差し替え
- [ ] ログイン画面（ワンクリックのゲストログインボタン含む）と共有閲覧専用ページの実装

## Phase 3: 世界観の仕上げ・公開
- [ ] 自作ドット絵（32×32px PNG）の差し替えとネオン発光（Glow）演出の調整
- [ ] 効果音（「しゅぽん！」・弾き音）とLo-fi 8bit版『月の光』BGMの組み込み
- [ ] Renderスリープ対策（トップ表示時のバックグラウンドヘルスチェック＋ローディング演出）
- [ ] Vercel（フロント）＋ Render（バックエンド）へのデプロイと本番疎通確認
- [ ] GitHub `README.md` の整備（コンセプト・操作方法・技術構成・こだわりポイント）