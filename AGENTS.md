# AGENTS.md — プロジェクト開発ルール（ハーネス）

このリポジトリは、2Dアナログドット絵風のスペースデブリ惑星づくりWebゲーム（ポートフォリオ作品）です。
実装・修正を行う前に、必ず `docs/design.md`（仕様の正）と `docs/tasks.md`（進捗）を参照してください。

## 1. 技術スタック・ディレクトリ構成
モノレポ構成とする。
- `/frontend`: React + TypeScript (Vite) + HTML5 Canvas 2D
- `/backend`: Ruby on Rails (APIモード) + PostgreSQL (Neon)
- `/docs`: `design.md`（設計書）, `tasks.md`（タスク管理）

## 2. 設計上の絶対ルール（禁止事項・制約）
以下のルールは明示的な指示がない限り厳守すること。

### フロントエンド
- **CanvasとReactの分離**: 60fpsのゲームループ・物理挙動・描画はすべてCanvas側のクラス/モジュールで完結させ、Reactの `useState` で毎フレーム更新しないこと。
- **操作方式**: マウス・タッチ両対応のため、必ず **Pointer Events**（`pointerdown`, `pointermove`, `pointerup`）で実装すること。
- **ゲームバランス**:
  - 制限時間ありモードは **60秒** とする。
  - 画面内の同時出現デブリ数は **5〜7個程度** に抑え、宇宙の余白と静けさを保つこと。
- **素材差し替え前提**: パーツは32×32px規格。初期実装ではCanvas上の簡易ドット絵（プレースホルダー）で描画しつつ、`public/assets/parts/{key}.png` が存在すれば自動で画像描画に切り替わる設計にすること。
- **ドット絵のぼやけ防止**: Canvas描画時は `ctx.imageSmoothingEnabled = false` を適用すること。

### バックエンド・認証・インフラ
- **認証方式**: Vercel（フロント）とRender（バックエンド）のクロスオリジン構成のため、**JWT（`Authorization: Bearer <token>`）** を使用すること。Cookie/Sessionベースの認証は禁止。
- **API仕様**: `docs/design.md` に定義されたエンドポイント名・JSONキー名（特に `planets.parts_data` の構造）を勝手に変更しないこと。
- **勝手なライブラリ追加の禁止**: 新たなnpmパッケージやGemを追加する場合は、事前に理由を説明して確認を取ること。

## 3. 検証ルール（Self-Check）
コードを変更・追加した後は、必ず以下のコマンドを実行し、エラーがゼロであることを確認してから完了報告すること。

- **Frontend (`/frontend`)**:
  - 型チェック: `npm run typecheck`（または `npx tsc --noEmit`）
  - ビルド確認: `npm run build`
- **Backend (`/backend`)**:
  - テスト実行: `bundle exec rspec`
  - マイグレーション確認: `bundle exec rails db:migrate:status`

## 4. 作業の進め方
- `docs/tasks.md` の未完了タスクを **1つずつ** 実装する。
- 1タスク完了ごとに動作確認を行い、`docs/tasks.md` のチェックボックスを `[x]` に更新する。
- 仕様に迷いが生じた場合は勝手に推測せず、`docs/design.md` との整合性を確認して質問すること。