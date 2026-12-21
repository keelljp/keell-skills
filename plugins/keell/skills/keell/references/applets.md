# アプリ（applet）を作る

KEELLのタスクから開いて使う「アプリ」を作り、登録し、タスクに紐づけるときに読む。ここに書いたルールに従わないアプリは、アップロードできないか、開いても動かない。

- ひな形：`assets/applet-template/`（`index.html` `app.js` `style.css` `keell-applet.js`）。新しく作るときは、このフォルダをまるごとコピーして書き足す
- SDK：`assets/applet-template/keell-applet.js`。中身は書き換えない
- 画面での操作手順（登録、タスクへの紐づけ、URLパラメータの設定、変更と削除）は、利用ガイドの「[アプリ機能](https://doc.keell.jp/4366968af98c818cba74c09f05c60234)」を案内する

## 1. アプリとは

- HTML・CSS・JavaScriptだけでできた**静的なWebアプリ**。サーバー側の処理は書けない
- zipにまとめて登録し、タスク（またはタスクテンプレート）に紐づけて使う。登録はMCP（`applet_create`）か、KEELLの画面の「設定 → アプリ」から
- 利用者がタスクから「アプリを開く」と、KEELLの画面の中に**iframe**で表示される
- アプリはKEELLとは**別のドメイン**（`https://{アプリID}.app.keell-apps.jp/...`）で動く
- KEELLのデータを操作するときは、SDK（`keell-applet.js`）を通してKEELLの画面に依頼する。KEELLの画面が、開いているユーザーとして実行する。**アプリからKEELLのAPIをfetchで直接呼ぶことはできない**
- SDKでできるのは、開いたタスクの完了と、そのタスクへのファイルの添付だけ。ほかのタスクの読み書き・一覧の取得はできない。できないことが要件に入っていたら、作る前にユーザーに伝える
- 無料プラン以外のすべてのプランで使える。登録・変更・削除はオーナー・管理者、紐づけはそのタスク（テンプレート）を編集できる人、開いて使うのは紐づけたタスクを開ける人（ゲストユーザーも開ける）

## 2. 作る手順

1. **要件を確かめる**：何をするアプリか、どのタスクで使うか、KEELLから受け取る値（パラメータ）、完了時に工数を渡すか、添付するファイルがあるか。要件に1章の「できないこと」が入っていないかを見る
2. **ひな形をコピーして書く**：`assets/applet-template/` を作業用のフォルダにコピーし、`index.html` `app.js` `style.css` を書き換える。3章のルールを守る。ファイルを足すときも、許可された拡張子だけにする
3. **確かめる**：7章のチェックリストを1つずつ通す。ファイル数・合計サイズ・拡張子・`/` で始まるパス・インラインスクリプトは、目で見ずにコマンドで確かめる
4. **zipにする**：`index.html` がzipの**ルート**に来るように、フォルダの中に入ってから固める（例：`cd app && zip -r ../app.zip .`）。`.DS_Store` などの隠しファイルを入れない
5. **登録する**：ユーザーに「名前・説明・アイコン・色・どのワークスペースか」を見せて確認を取ってから `applet_create`（6章）。直すときは `applet_update` に `zipBase64` を渡して差し替える
6. **紐づける**：どのタスク（テンプレート）に、どのパラメータで紐づけるか、「アプリからのみ完了」をオンにするかを見せて確認を取ってから `applet_task_bind` / `applet_task_template_bind`
7. **使い方を伝える**：パラメータのキーと意味、開き方（タスクの「アプリを開く」）、プレビューではタスクを操作できないことを伝える

MCPで登録できないとき（ユーザーがオーナー・管理者でない、権限を許可していない、zipが大きい）は、作ったzipをユーザーに渡し、KEELLの「設定 → アプリ」からアップロードしてもらう。

## 3. 必ず守るルール

### 3.1 ファイル構成

- zipのルートに `index.html` を置く（これが最初に開かれる）
- 使える拡張子は次のものだけ。それ以外のファイル（`.md` `.txt` `.map` など）が入っているとアップロードできない。アプリの説明はREADMEではなく、登録のときの「説明」（`description`）に書く
  `html` `css` `js` `mjs` `json` `svg` `png` `jpg` `jpeg` `gif` `webp` `woff` `woff2`
- 上限
  - ファイル数：40個まで
  - 展開後の合計：2 MBまで
  - zip自体：2.5 MBまで
- `keell-applet.js`（SDK）を同梱する

### 3.2 パスは必ず相対パスで書く

アプリのURLには読み込み用のトークンが入っている（`https://{id}.app.keell-apps.jp/{トークン}/index.html`）。`/` から始まる絶対パスで書くとトークンが外れて読み込めない。

```html
<!-- OK -->
<link rel="stylesheet" href="./style.css" />
<script src="./keell-applet.js"></script>
<img src="./images/logo.png" alt="" />

<!-- NG（読み込めない） -->
<link rel="stylesheet" href="/style.css" />
```

JavaScriptの `fetch` も同じ（`fetch("./data.json")` はOK、`fetch("/data.json")` はNG）。`<base>` タグは使わない。

トークンには有効期限がある（タスクから開いたときは8時間、設定画面のプレビューは15分）。期限を過ぎると、アプリのファイルを新しく読み込めなくなる。使うファイル（JSON・画像・追加のスクリプトなど）は、開いた直後にまとめて読み込んでおく。

### 3.3 セキュリティ上の制限（Content-Security-Policy）

アプリは次の制限の下で動く。違反したものはブラウザが黙ってブロックする。

| できないこと | 代わりにすること |
|---|---|
| インラインスクリプト（`<script>...</script>`、`onclick="..."` などの属性） | JavaScriptは `.js` ファイルに書き、`addEventListener` でイベントを登録する |
| `eval`、`new Function`、文字列を渡す `setTimeout` | 使わない |
| CDNなど外部のスクリプト・CSS・フォントの読み込み | ライブラリやフォントもファイルとしてzipに同梱する |
| 外部への通信（fetch / XMLHttpRequest / WebSocket） | 使わない。必要なデータはzipにJSONとして入れるか、KEELLから渡されるパラメータを使う |
| 外部の画像の表示 | 画像はzipに同梱する（`data:` / `blob:` のURLは使える） |
| フォームの送信（外部へのPOST） | 使わない。入力値はJavaScriptで扱う |
| KEELLの画面（親ウィンドウ）のDOMやURLを読む、親のタブを移動させる | できない。KEELLへの依頼はSDKを使う |
| 外部サイトをアプリの中で開く | リンクに `target="_blank" rel="noopener"` を付けて新しいタブで開く |

使えるもの：

- インラインの `style` 属性と `<style>` タグ
- `localStorage` / `sessionStorage`（アプリごとに分かれている）。ただしアプリはKEELLとは別サイトのiframeで動くため、ブラウザ（特にSafari）によっては保存した値が消えることがある。消えて困るデータの保存には使わず、結果はファイルの添付（`attachFile`）などでKEELLに残す
- 新しいタブを開くリンク（`target="_blank"`）
- `alert` / `confirm` / `prompt`
- ファイルのダウンロード（`<a download>` やBlob URL）

### 3.4 その他

- 状態の保存に**Cookieは使わない**（別サイトのiframeなので、ブラウザによっては保存されない）
- **APIキーやパスワードなどの秘密情報をzipに入れない**。タスクを見られる人は誰でもアプリのファイルを読める
- KEELLから渡される値（パラメータなど）を画面に出すときは、`innerHTML` ではなく**`textContent`**を使う。パラメータはKEELLの利用者が自由に書ける値なので、HTMLとして扱うと画面を書き換えられるおそれがある

## 4. SDKの使い方

### 4.1 読み込み

`index.html` で、アプリ本体のスクリプトより**前に**読み込む。読み込むと `window.keell` が使える。

```html
<script src="./keell-applet.js"></script>
<script src="./app.js"></script>
```

### 4.2 接続する：`keell.ready(timeoutMs?)`

```js
const app = await keell.ready();
```

- KEELLの画面とつながると、`app` オブジェクトを返す
- KEELLの外（ブラウザで直接開いたときなど）では、`timeoutMs` ミリ秒（既定5000）後に失敗する。失敗したときは「KEELLから開いてください」などの表示にする

### 4.3 `app` オブジェクト

| プロパティ | 型 | 内容 |
|---|---|---|
| `app.version` | number | 連携の仕組みのバージョン（現在 `1`） |
| `app.mode` | `"task"` / `"preview"` | `task`：タスクから開いた。`preview`：設定画面のプレビューで開いた |
| `app.context` | object | KEELLから渡された値（下記） |

`app.context` の中身（`mode` が `task` のとき）：

| キー | 型 | 内容 |
|---|---|---|
| `params` | `{ [key: string]: string }` | タスクに設定されたパラメータ。値はすべて文字列。値の元になるストリームプロパティが未設定なら空文字（マイタスクにはストリームのプロパティがないので、プロパティから渡す値は常に空文字） |
| `taskId` | string | 開いたタスクのID |
| `streamId` | string / null | タスクが属するストリームのID。マイタスクのときは `null` |
| `workspace` | string | ワークスペース名 |

- `mode` が `preview` のときは `context` が空（`{}`）
- `params` のキーと値は、紐づけるときに決める（6章）。アプリが使うキーと意味は、登録のときの「説明」に書いておく
- キーに `taskId` `streamId` `workspace` `token` `apiOrigin` `t` は使えない
- パラメータは最大20個、キーは64文字まで

### 4.4 タスクを完了する：`app.completeTask(options?)`

```js
await app.completeTask({ effortMinutes: 30 });
```

| オプション | 型 | 内容 |
|---|---|---|
| `effortMinutes` | number（1以上の整数） | 工数（分）。**工数計測が有効なタスクでは必須**。開いている利用者の工数として記録される |

- 完了できるのは、アプリを開いたタスク自身だけ（別のタスクは指定できない）
- タスクに「アプリからのみ完了を許可する」が設定されていると、KEELLの画面からは完了できず、このメソッドでしか完了できない
- 工数計測が有効かどうかはアプリからは分からない。工数の入力欄を用意して、値を渡す
- 成功すると `{ completed: true }` を返し、その直後にKEELLがアプリの画面を閉じる。完了後の表示や処理には頼らない（表示は呼ぶ前に出しておく）

### 4.5 ファイルを添付する：`app.attachFile(file, name?)`

```js
// <input type="file"> で選ばれたファイル
await app.attachFile(input.files[0]);

// アプリで作ったデータ（Blob の場合は名前が必須）
const blob = new Blob([csvText], { type: "text/csv" });
await app.attachFile(blob, "result.csv");
```

- アプリを開いたタスクに添付される
- 1ファイル10 MBまで
- 成功すると `{ attached: true }` を返す

### 4.6 その他の依頼：`app.request(method, args)`

上の2つ以外の操作用。現在KEELLが受け付ける `method` は `task.complete` と `task.attachFile` だけで、それ以外は失敗する。通常は `completeTask` / `attachFile` を使う。

### 4.7 エラー

すべての操作はPromiseを返し、失敗すると `Error` でrejectされる。必ず `try / catch` で受けて、`error.message` を利用者に表示する。エラーの文言は変わることがあるので、文言で処理を分けない。

| 状況 | エラーの例 |
|---|---|
| プレビューで開いている | `this applet is opened as a preview` |
| 工数が必要なのに渡していない、権限がない | `failed to complete the task (effortMinutes may be required)` |
| 工数が1以上の整数でない | `effortMinutes must be a positive integer` |
| 添付するものがFile / Blobでない | `file must be a File or Blob` |
| Blobに名前を渡していない | `file name is required` |
| ファイルが10 MBを超えている | `File is too large` |
| 添付のアップロードや保存に失敗した | `failed to attach the file` など |
| 受け付けていない操作 | `unsupported method: ...` |

## 5. ひな形

`assets/applet-template/` にある。接続、プレビューのときの表示、パラメータの表示（`textContent`）、工数を渡して完了、失敗したときの表示まで入っている。

- `index.html`：SDKをアプリ本体より前に読み込む
- `app.js`：`keell.ready()` → `mode` で分岐 → 完了ボタン
- `style.css`：最小限の見た目
- `keell-applet.js`：SDK（書き換えない）

## 6. MCPで登録・紐づける

| ツール | 内容 | 必要な権限 |
|---|---|---|
| `applet_search` | 登録済みのアプリを探す（紐づけるアプリのIDを調べる） | アプリ・マイタスク・ストリーム・テンプレートのいずれかの閲覧 |
| `applet_create` | アプリを登録する | アプリの作成 |
| `applet_update` | 名前・説明・アイコン・色を変える。`zipBase64` を渡すと中身を差し替える | アプリの編集 |
| `applet_download` | 登録済みのアプリのzipを取得する（直してから `applet_update` で差し替えるときに使う） | アプリの閲覧 |
| `applet_delete` | アプリを削除する（タスクやテンプレートに紐づいていると削除できない。先に紐づけを解除する） | アプリの削除 |
| `applet_task_bind` | タスクにアプリを紐づける | マイタスクかストリームの編集 |
| `applet_task_template_bind` | タスクテンプレートにアプリを紐づける。そのテンプレートから作ったタスクに引き継がれる | テンプレートの編集 |
| `applet_task_unbind` | タスクからアプリの紐づけを解除する | マイタスクかストリームの編集 |
| `applet_task_template_unbind` | タスクテンプレートからアプリの紐づけを解除する | テンプレートの編集 |

**登録（`applet_create`）**

- 必須：`name`、`description`、`icon`、`color`、`zipBase64`、`workspace`
- `icon`：`dashboard` `description` `checklist` `folder` `cloud` `link` `code` `image` `tableChart` `calendar` `person` `settings` `bolt` `flag` `star` `inventory` のどれか
- `color`：`#4CAF50`（緑） `#2196F3`（青） `#FFEB3B`（黄） `#FF9800`（橙） `#F44336`（赤） `#9C27B0`（紫） `#757575`（灰）のどれか
- `description` には、何をするアプリか、使うパラメータのキーと意味、工数を渡すかを書く
- `zipBase64` はzipをbase64にした文字列。base64の文字列はそのままツールの引数として書き出すので、大きいzipは渡しきれない。画像やライブラリを同梱して数十KBを超えるようなら、zipをユーザーに渡して画面からアップロードしてもらう

**紐づけ（`applet_task_bind` / `applet_task_template_bind`）**

- `params` は `{ key, source, value }` の配列。`source: "literal"` は `value` をそのまま渡し、`source: "property"` は `value` に書いたストリームプロパティのキーの値を渡す。マイタスクに紐づけるときは `property` の値が常に空文字になるので、`literal` を使う
- `params` は送った内容で**置き換わる**。すでに紐づいているタスクのパラメータを1つ足すときも、今のパラメータを全部送る
- `completeOnlyByApplet: true` にすると、タスクはアプリからしか完了できなくなる。アプリが動かないと誰も完了できなくなるので、オンにするのは頼まれたときだけ
- 運用中のストリームのタスクでは、紐づいているアプリを別のアプリに変えられない

**紐づけの解除（`applet_task_unbind` / `applet_task_template_unbind`）**

- 解除すると、そのタスクの「アプリからのみ完了」の設定も一緒に消える
- 運用中のストリームのタスクからは解除できない
- タスクテンプレートから解除しても、そのテンプレートからすでに作ったタスクの紐づけは残る（引き継がれるのは作るときだけ）

**権限**

- 登録・更新・取得・削除は、KEELLのオーナーか管理者のユーザーだけが実行できる
- MCPの接続時に「アプリ」の権限を許可していないと、これらのツールは使えない。あとから権限を足すときは、KEELLとの接続をいったん切ってつなぎ直し、許可し直してもらう

## 7. 登録前のチェックリスト

- [ ] zipのルートに `index.html` がある
- [ ] `keell-applet.js` を同梱し、アプリ本体より前に読み込んでいる
- [ ] すべてのパスが相対パス（`/` で始まらない）
- [ ] インラインスクリプト・`onclick` などの属性・`eval` を使っていない
- [ ] 外部のCDN・API・画像・フォントを使っていない（必要なものは同梱している）
- [ ] 使っている拡張子が許可されたものだけ（README・ソースマップ・隠しファイルが入っていない）で、ファイル数と容量が上限内
- [ ] KEELLから受け取った値は `textContent` で表示している
- [ ] 秘密情報を含めていない
- [ ] `keell.ready()` の失敗と、`preview` モードのときの表示を用意している
- [ ] アプリのファイルは開いた直後に読み込んでいる（時間がたってから読み込まない）
- [ ] 消えて困るデータを `localStorage` だけに保存していない
- [ ] 工数を記録するタスクで使うなら、完了で工数（`effortMinutes`）を渡している（工数計測が有効かどうかはアプリから分からないので、分からなければ工数の入力欄を用意して渡す）
- [ ] すべてのSDKの呼び出しで、失敗したときに利用者へ結果を表示している
