# スペースデブリ惑星づくりゲーム 基本設計書

## 1. 企画・要件定義

### コンセプト
**宇宙のごみが、宝物になる。**
スペースデブリを集めて、自分だけの惑星を作ろう。
（※別案：誰かの忘れ物が、あなたの星になる。）

### ターゲット・利用シーン
- 癒されたい人、収集癖がある人、創作意欲のある人
- ポートフォリオとして、WebブラウザからURLを開くだけですぐ遊べて世界観が伝わる体験を目指す

### 機能一覧
- **必須（MVP）**
  - ログイン機能（通常ログイン ＋ ワンクリックのゲストログイン）
  - 収集モード（時間制限あり：60秒）
  - 収集モード（時間制限なし：無限漂流モード）
  - パーツ図鑑（ログイン限定・SNS共有可能）
  - 完成惑星の鑑賞モード（PNG保存・SNS共有可能）
- **余力があれば（Nice to have）**
  - 惑星の成長に合わせたBGMの段階変化

### 技術スタック・インフラ構成
- **フロントエンド**: React + TypeScript (Vite) + HTML5 Canvas 2D
- **バックエンド**: Ruby on Rails (APIモード)
- **デプロイ先**: Vercel（フロントエンド） / Render（バックエンド）
- **データベース**: Neon (PostgreSQL)

---

## 2. 画面一覧・画面遷移

- **タイトル画面**: モード選択（60秒 / 無限漂流）、ログイン画面・図鑑画面への導線
- **ログイン画面**: メール・パスワードでの登録/ログイン、ゲストログインボタン
- **収集モード画面**: Canvasでのプレイ画面（タイマー、途中完成ボタン、BGM/SE切替）
- **鑑賞画面**: 完成した惑星の自転プレビュー、惑星名の入力・保存、PNGダウンロード、SNS共有
- **図鑑画面**: 全20種のコレクション一覧（未発見はシルエット）、SNS共有
- **共有閲覧専用画面**: 未ログインユーザーでも共有URLから他人の惑星・図鑑を閲覧可能

---

## 3. ゲームコア仕様（Canvas側）

### 操作方法（Pointer Eventsで実装）
- **移動**: 宇宙空間をマウスドラッグ（またはスワイプ）して慣性移動
- **吸着**: 移動してプレイヤー（小さな岩）の引力円に入ったデブリが「しゅぽん！」と吸着
- **はがす**: くっついたデブリをクリック（タップ）して外側へドラッグ（スワイプ）で弾き飛ばす

### ゲームバランス・演出方針
- **制限時間**: 時間制限ありモードは **60秒**（無限モードは「完成」ボタンで終了）
- **漂流物の出現**: 画面内の同時出現数は **5〜7個程度** に抑え、宇宙の余白と静けさを重視する
- **ビジュアル方針**:
  - 2Dアナログドット絵（32×32px規格）
  - 背景は真っ黒ではなく深い青紫をベースにし、うっすらと粒状のノイズ（アナログ感）を乗せる
  - 吸着したパーツは岩からニョキッと突き出すシルエットにする
  - ネオン看板や宝石は淡い発光（Glow）演出を加える
- **サウンド方針**:
  - BGM: Lo-fi 8bitアレンジのドビュッシー『月の光』
  - SE: 吸着時のポップな「しゅぽん！」音、弾き飛ばし音

### パーツ仕様（全20種・5カテゴリ）
#### 1. 岩石系 (`rock`)
- `moon_piece` / 月のかけら：月の石。裏側に、誰かがいた。
- `ice_piece` / 氷のかけら：宇宙の何％かは、氷のかけら漂っている
- `moss_stone` / こけのむすまでのかけら：きっと日本から届いた石

#### 2. 鉱石系 (`gem`)
- `amethyst` / アメジスト：夜更けの空を、そのまま閉じ込めたような紫。
- `diamond` / ダイアモンド：誰かの約束だったのか、ただの星の涙なのか。
- `ruby` / ルビー：冷たい宇宙の中で、ここだけほんのり温かい。
- `sapphire` / サファイヤ：遠くから見た、青い地球の色に似ている。
- `bismuth` / ビスマス：自然のいたずらか、誰かが組んだ小さな迷路。

#### 3. 看板系 (`sign`)
- `neon_sign` / ネオン看板：誰かの夜を彩った、あの日の看板
- `arrow_sign` / 矢印看板（交通看板）：誰かの旅を喜んだ、あの日の看板
- `bar_sign` / 酒場の看板：誰かとお酒を交わした、あの日の看板
- `traffic_light` / 信号機：誰かの安全を祈った、あの日の看板

#### 4. 宇宙飛行の破片 (`space`)
- `rocket` / ロケット：重力を振り切った日、たしかに夢を乗せていた。
- `satellite` / 人工衛星：役目を終えても、まだ誰かに手を振っている。
- `gps_satellite` / GPS衛星：迷子になったあなたの居場所を、今も探している。
- `probe` / 探査機：ずっと遠くを見てきた。もう、少し休んでもいい。

#### 5. 漂流物 (`drift`)
- `alien` / 宇宙人：ゴミに紛れて、しれっとくっついてきた。（※惑星上で動く・弾くとリアクション）
- `record` / 誰かのレコード：針を落とせば、懐かしい夜が回りだす。
- `glowing_bottle` / 光るガラス瓶：手紙はもう読めないけれど、光だけが残った。
- `boombox` / 古いラジカセ：宇宙のノイズを拾って、ときどき歌う。

---

## 4. データベース設計（PostgreSQL / Neon）

### `users`（ユーザー）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | bigint | PK | ユーザーID |
| `name` | string | NOT NULL | 表示名（ゲスト時は自動生成） |
| `email` | string | UNIQUE, NULL可 | メールアドレス（ゲスト時はNULL） |
| `password_digest` | string | NULL可 | ハッシュ化パスワード（bcrypt） |
| `is_guest` | boolean | NOT NULL, default: false | ゲストユーザー判定フラグ |
| `share_id` | string | UNIQUE, NOT NULL | 図鑑共有用のランダム文字列 |

### `parts`（パーツマスタ：全20種）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | bigint | PK | パーツID |
| `key` | string | UNIQUE, NOT NULL | 識別子（例: `moon_piece`） |
| `name` | string | NOT NULL | パーツ名 |
| `category` | string | NOT NULL | `rock` / `gem` / `sign` / `space` / `drift` |
| `rarity` | integer | NOT NULL | 1: コモン, 2: レア, 3: 激レア |
| `description` | text | NOT NULL | 図鑑用の1行フレーバーテキスト |
| `image_path` | string | NOT NULL | ドット絵画像のパス（32×32px PNG） |

### `user_parts`（図鑑：発見済みパーツ）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | bigint | PK | ID |
| `user_id` | bigint | FK (`users.id`), NOT NULL | ユーザーID |
| `part_id` | bigint | FK (`parts.id`), NOT NULL | パーツID |
| `discovered_at` | datetime | NOT NULL | 初回発見日時 |
※ `(user_id, part_id)` に複合ユニーク制約

### `planets`（保存した惑星データ）
| カラム名 | 型 | 制約 | 説明 |
| :--- | :--- | :--- | :--- |
| `id` | bigint | PK | 惑星ID |
| `user_id` | bigint | FK (`users.id`), NOT NULL | 作成者ID |
| `title` | string | NOT NULL | 惑星の名前 |
| `mode` | string | NOT NULL | `timed`（60秒） / `endless`（無限） |
| `parts_data` | jsonb | NOT NULL | パーツ配置配列 `[{ part_key, angle, distance, rotation, scale }]` |
| `share_id` | string | UNIQUE, NOT NULL | 共有URL用のランダム文字列 |

---

## 5. API設計（Ruby on Rails APIモード）

- ベースURL: `/api/v1`
- 認証方式: JWT（`Authorization: Bearer <token>`）

### 認証系
- `POST /auth/signup`: 新規登録
- `POST /auth/login`: ログイン
- `POST /auth/guest`: ゲストログイン（即座にゲストユーザー作成＆JWT返却）
- `GET /auth/me`: ログイン中ユーザー情報取得

### 図鑑系
- `GET /parts`: 全パーツ一覧（ログイン時は `discovered` フラグ付与）
- `POST /user_parts`: 拾ったパーツを図鑑に登録（`{ part_keys: [...] }`）
- `GET /share/dex/:share_id`: 共有URL用・特定ユーザーの図鑑取得（認証不要）

### 惑星・共有系
- `GET /planets`: 自分の保存済み惑星一覧
- `POST /planets`: 惑星の保存（`{ title, mode, parts_data }`）
- `DELETE /planets/:id`: 惑星の削除
- `GET /share/planets/:share_id`: 共有URL用・特定惑星の取得（認証不要）

---

## 6. 非機能要件・制約
- 対応環境: PCブラウザ（Pointer Eventsで実装しスマホ操作も考慮）
- ドット絵規格: 32×32px 透過PNG（初期はCanvasプレースホルダーで描画し差し替え可能にする）