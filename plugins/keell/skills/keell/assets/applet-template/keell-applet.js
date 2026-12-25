/**
 * KEELL アプリ用 SDK（アプリの zip に同梱して <script src="keell-applet.js"> で読む）。
 *
 * アプリは KEELL の画面に iframe で埋め込まれて動く。タスクの操作は KEELL の画面へ
 * postMessage で依頼し、KEELL の画面がログイン中のユーザーとして実行する。
 * アプリには認証情報を渡さないので、fetch で KEELL の API を直接呼ぶことはできない。
 *
 *   const app = await keell.ready();
 *   app.context.params   // タスクに設定したパラメータ
 *   app.context.taskId   // 開いたタスクの ID
 *   await app.getTask();                   // 開いたタスク（説明・コメント・添付も）
 *   await app.getStreamTasks();            // 同じストリームのタスク
 *   await app.getNextTasks();              // 次のタスク
 *   await app.updateTask({ description: "本文", tagIds: [] }); // 説明とタグの編集
 *   await app.comment("本文");             // 開いたタスクへのコメント
 *   await app.attachLink("https://...", "名前");
 *   await app.updateStreamProperties({ key: "value" });
 *   await app.skipTask();
 *   await app.completeTask({ effortMinutes: 30 }); // 工数（分）。工数計測が有効なタスクでは必須
 *   await app.attachFile(file);            // File、または Blob と名前
 *   await app.commentNextTasks("本文");     // 次のタスクにコメントする（完了する前に呼ぶ）
 *   await app.attachFileToNextTasks(file); // 次のタスクに添付する（完了する前に呼ぶ）
 *   await app.attachLinkToNextTasks("https://...", "名前");
 *   await app.request("method", args);     // 上記以外の操作（KEELL 側が許可したものだけ通る）
 *
 * 設定画面のプレビュー（mode: "preview"）では、タスクの操作はすべて失敗する。
 */
(() => {
	var init = new Promise((resolve) => {
		function onMessage(event) {
			// 親（KEELL の画面）以外からのメッセージは無視する
			if (event.source !== window.parent) {
				return;
			}
			var data = event.data;
			if (data?.type !== "keell:init" || !event.ports?.[0]) {
				return;
			}
			window.removeEventListener("message", onMessage);
			resolve({ data: data, port: event.ports[0] });
		}
		window.addEventListener("message", onMessage);
	});

	function connect(initial) {
		var port = initial.port;
		var seq = 0;
		var pending = new Map();
		port.onmessage = (event) => {
			var message = event.data || {};
			var entry = pending.get(message.id);
			if (!entry) {
				return;
			}
			pending.delete(message.id);
			if (message.ok) {
				entry.resolve(message.result);
			} else {
				entry.reject(new Error(message.error || "request failed"));
			}
		};
		function call(method, args) {
			return new Promise((resolve, reject) => {
				seq += 1;
				pending.set(seq, { resolve: resolve, reject: reject });
				port.postMessage({ id: seq, method: method, args: args });
			});
		}
		return {
			version: initial.data.version,
			mode: initial.data.mode,
			context: initial.data.context || {},
			request: call,
			getTask: () => call("task.get"),
			/** 同じストリームのタスクの配列。マイタスクでは空 */
			getStreamTasks: () => call("stream.getTasks"),
			/** このタスクを完了したときに次になるタスクの配列 */
			getNextTasks: () => call("nextTasks.list"),
			/** タスクに付けられるワークスペースのタグの配列 */
			getTags: () => call("tags.list"),
			/** changes.description: Markdown、changes.tagIds: タグの ID の配列。どちらも全体を置き換える */
			updateTask: (changes) =>
				call("task.update", {
					description: changes ? changes.description : undefined,
					tagIds: changes ? changes.tagIds : undefined,
				}),
			comment: (text) => call("task.comment", { text: text }),
			/** 渡したキーだけを書き換える。ほかのプロパティは残る */
			updateStreamProperties: (properties) =>
				call("stream.updateProperties", { properties: properties }),
			/** 成功すると KEELL がアプリを閉じる */
			skipTask: () => call("task.skip"),
			/** options.effortMinutes: 工数（分、1 以上の整数） */
			completeTask: (options) =>
				call("task.complete", {
					effortMinutes: options ? options.effortMinutes : undefined,
				}),
			attachFile: (file, name) =>
				call("task.attachFile", { file: file, name: name }),
			attachLink: (url, name) =>
				call("task.attachLink", { url: url, name: name }),
			/** 次のタスクすべてにコメントする。{ taskCount } を返す（次のタスクがなければ 0） */
			commentNextTasks: (text) => call("nextTasks.comment", { text: text }),
			/** 次のタスクすべてに添付する。{ taskCount } を返す（次のタスクがなければ 0） */
			attachFileToNextTasks: (file, name) =>
				call("nextTasks.attachFile", { file: file, name: name }),
			/** 次のタスクすべてにリンクを付ける。{ taskCount } を返す（次のタスクがなければ 0） */
			attachLinkToNextTasks: (url, name) =>
				call("nextTasks.attachLink", { url: url, name: name }),
		};
	}

	var connected = init.then(connect);

	window.keell = {
		/** KEELL の画面とつながったら解決する。単体で開いたときは timeoutMs 後に失敗する。 */
		ready: (timeoutMs) => {
			var limit = typeof timeoutMs === "number" ? timeoutMs : 5000;
			return new Promise((resolve, reject) => {
				var timer = setTimeout(() => {
					reject(new Error("KEELL の画面から開かれていません"));
				}, limit);
				connected.then((app) => {
					clearTimeout(timer);
					resolve(app);
				});
			});
		},
	};
})();
