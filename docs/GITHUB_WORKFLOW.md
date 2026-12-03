# GitHub から確認・公開まで

公開サイト：https://toma-relay.pages.dev/

ソースと修正の依頼：https://github.com/morikyun/toma-relay

TOMA推し活部のサイトと同じ仕組みです。Cloudflare Pages の Git 連携は使わず、GitHub Actions が組み立てたサイトを Cloudflare Pages に上げます（Direct Upload）。このページは、依頼を受けて公開する運営向けの手順です。

## ふだんの流れ

1. サイトの「声を届ける」（https://toma-relay.pages.dev/feedback/ ）から、6つのフォーム（灯火を呼びたい／開催地を登録・更新する／動画・ブログを紹介する／まちがい・表示のくずれを直す／サイトへのアイデア／質問・相談）を選んで登録してもらいます。GitHub の **Issues → New issue** からも同じフォームを選べます。フォームに合わせて、Type（まちがい・表示のくずれを直すは Bug、サイトへのアイデアは Feature、ほかは Task）と、ラベル（呼びたい／開催地／紹介／直す／アイデア／質問）が自動でつきます。GitHub がはじめての方には、[README](../README.md) の登録ガイド（画面の進み方と、GitHub の言葉の案内）を案内してください。
2. 運営が内容を確かめ、Codex に Issue の URL を渡して「この Issue に対応して PR を作って」と頼みます。Issue を登録しただけで AI が動き出す設定ではありません。
3. PR ができると、**Build and test**（内容のチェックと組み立て）が動きます。同じリポジトリのブランチからの PR では、**Deploy preview** が morikyun の承認を待ちます。
4. **Files changed** で変更を確かめます。文章や開催地の依頼なのに、`.github/`・`scripts/`・`assets/`・`docs/`・`package.json`・`AGENTS.md` に説明のない変更があれば、承認せずに確かめてください。問題がなければ、Actions の **Review deployments** で `preview` を選び、**Approve and deploy** を押します。これは確認用サイトを出すための承認で、本番の承認とは別です。Codex はこの承認を代わりにしません。
5. **Deploy preview** が成功したら、PR の **View deployment** から確認用サイトを開き、変わったページを見ます。日付で変わるところは、アドレスのうしろに `?today=2027-01-12` のようにつけると、その日の表示を前もって見られます。
6. 問題がなければ、morikyun が **Squash and merge → Confirm squash and merge** を押します。これを本番公開の承認とします。
7. もう一度チェックが通ると、https://toma-relay.pages.dev/ に自動で公開されます。失敗したときは Actions で理由を確かめ、直す PR を作るか、ジョブを再実行します。

追加のコミットや再実行で、また承認待ちになることがあります。そのときも、差分を確かめてから承認してください。

### 「呼びたい」の声を受けたら

ラベル「呼びたい」の Issue は、サイトを直す依頼ではなく、運営と話すための入口です。PR は作りません。

- まず Issue のコメント欄でお返事します。くわしいお話（連絡先・会場や日にちの候補など）は、Messenger など公開されない方法に移ります。公開の Issue に、連絡先を書いてもらう必要はありません。
- まだ発表していない計画（会場や日にち）が書かれていたら、下の「個人情報が公開の Issue に書かれたとき」と同じように、編集の履歴ごと消します。
- 開催が発表されたら、「開催地を登録・更新する」のフォームで登録してもらい、そこから PR を作ります。
- 同じ土地の声が重なったら、コメントでつなぎます。片方を閉じるときは、ラベル「同じ依頼あり」をつけます。

### 日付で切りかわる表示

「次の灯火」「灯った」「販売終了」「受付終了」、会が終わったあとのページ、ほかのサイトに貼るバッジは、日付で切りかわります。組み立てるときに、切りかわる日ごとの版も前もって作っておき、日本時間の0時に Cloudflare が切りかえて出します（くわしくは [制作・運営資料](SITE_MAINTENANCE.md) の「5. 日付で、表示が自動で切りかわります」）。組み立て直しを待ちません。

- 確認用サイトでは、アドレスのうしろに `?today=2027-01-12` をつけると、その日の表示を前もって見られます。ページを移っても続き、上の帯の「今日の表示にもどす」か `?today=` で、もとにもどります。本番では効きません。
- 毎日0時5分（日本時間）にも、main の内容で本番を組み立て直します。これは予備です。このときも、main のいちばん新しい内容が、morikyun のマージした PR であることを確かめてから公開します。
- 公開リポジトリでは、60日間なにも変更がないと、GitHub が毎日の実行を止めます。止まっても日付の切りかわりは続きますが、Actions の画面から有効にもどしておきます。
- すぐに組み立て直したいときは、Actions の「チェックと公開（Cloudflare Pages）」で **Run workflow** を押します（main を選び、morikyun が押したときだけ公開します）。

## 最初の設定

### 1. Cloudflare：公開先のプロジェクトを作る

1. Cloudflare のダッシュボードで **Workers & Pages** を開き、Pages の **アセットをアップロード**（Upload assets）を選びます。
2. プロジェクト名を `toma-relay` にして、手元で作ったサイト（`npm run build` でできる `dist` フォルダの中身、またはその zip）を上げます。これで https://toma-relay.pages.dev/ ができます。
3. アドレスが `toma-relay.pages.dev` になったことを確かめます。ほかのアドレス（`toma-relay-xxxx.pages.dev` など）になったときは、公開の処理が止まる作りです。ワークフローとこのページのアドレスを直してください。

GitHub から公開するのは、このプロジェクトだけです。ワークフローが新しいプロジェクトを作ることはありません。

### 2. Cloudflare：API トークンを作る

**My Profile → API Tokens → Create Token** で、**Account → Cloudflare Pages → Edit** の権限だけを持つトークンを作ります。対象は、このアカウントだけに絞ります。あわせて、アカウント ID（32けたの英数字）を控えます。

トークンは、チャット・Issue・PR・ファイルに書きません。次の GitHub の画面に、直接入れます。

### 3. GitHub：公開環境とシークレット

**Settings → Environments** に、`preview` と `production` があります。

- `preview`：**Required reviewers** に `morikyun`。本人が承認できるよう、**Prevent self-review** はオフにします。
- `production`：**Deployment branches and tags** で、ブランチ `main` だけを許可します。

それぞれの **Environment secrets** に、次の2つを登録します（両方の環境に、同じものを）。

- `CLOUDFLARE_ACCOUNT_ID`：Cloudflare のアカウント ID
- `CLOUDFLARE_API_TOKEN`：上で作ったトークン

**Settings → Secrets and variables → Actions** の **Repository secrets** には置きません。置くと、環境の承認を通らないワークフローからも使えてしまうためです。

登録したら、待っている PR の Actions で **Re-run failed jobs** を押します。承認待ちは、エラーではありません。

### 4. Cloudflare：無料の回数をこえたときの動き

日付で切りかえるプログラムは、無料プランでは、アカウント全体で1日10万回まで動きます（日本時間の朝9時にもどります）。数えるのは、ページを開いた回数とバッジが表示された回数で、写真や CSS は数えません。

ふだんは十分ですが、こえたときもページが出るように、`toma-relay` の **Settings** にある **Runtime** の **Fail open / closed** で、**Fail open** を選びます。こえたあいだは、プログラムを通さずに、毎日0時5分に組み立て直した版がそのまま出ます。

## 公開先と守り

- Cloudflare Pages のプロジェクト：`toma-relay`（Direct Upload）
- GitHub の本番ブランチ：`main`
- 確認用サイトのブランチ名：`pr-<PR番号>`。本番と同じ名前になったときは、公開を止めます。
- 日付で出し分けるプログラム：`dist/_worker.js`（`scripts/lib/date-switch.mjs` から作ります）。動くのは `_routes.json` に書いたページとバッジだけです。先の日付の版（`/_t/` の下）は、直接は開けません。どの版が出ているかは、ページの返事のヘッダー `X-Relay-Version`（組み立てた日の版は `base`、ほかは日付）で確かめられます。
- main への変更は PR からだけ。**Build and test** と **Deploy preview** の成功が必要で、管理者にも同じ決まりをあてます。直接の push・強制 push・削除はできません。
- マージは Squash だけ。マージしたら、作業用のブランチは自動で消えます。
- 外部（フォーク）からの PR には公開用のトークンを渡さず、チェックだけを行います。確認用サイトが必要なときは、内容を確かめてから、リポジトリの中の作業ブランチに取りこみます。

## 名前・言葉・写真の確認

GitHub のアカウント名だけでは、本人の確認になりません。お名前・ひと言・写真・リンクの追加や変更は、Messenger など知っている連絡先や、確認ずみの公式の情報で確かめてから承認します。Issue に「公開の許可がとれている」と書かれた写真も、同じように確かめます。公開の Issue に、個人の連絡先を書いてもらう必要はありません。

## 個人情報が公開の Issue に書かれたとき

本文を直すだけでは、前の内容が編集の履歴に残ります。**edited → Options → Delete revision from history** でその版を消すか、必要なら Issue ごと消します。

## コミットのメールアドレス

GitHub の **Settings → Emails** で、**Keep my email addresses private** と **Block command line pushes that expose my email** をオンにします。手元の Git にも、GitHub が表示する `users.noreply.github.com` のアドレスを設定します。

## もとに戻したいとき

ふだんは、戻したい PR を打ち消す **Revert** の PR を作り、確かめてからマージします。急ぐときは、Cloudflare の **Deployments** から前の本番に戻せます。そのときも、あとで GitHub 側に直す PR を作り、本番とソースをそろえます。

参考：[Cloudflare：GitHub Actions から Direct Upload で公開する](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/)、[GitHub：環境の設定](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
