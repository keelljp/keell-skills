const status = document.querySelector("#status");
const completeButton = document.querySelector("#complete");

const showParams = (params) => {
	const list = document.querySelector("#params");
	for (const [key, value] of Object.entries(params)) {
		const dt = document.createElement("dt");
		const dd = document.createElement("dd");
		dt.textContent = key; // KEELL から受け取った値は innerHTML で出さない
		dd.textContent = value;
		list.append(dt, dd);
	}
};

keell
	.ready()
	.then((app) => {
		if (app.mode === "preview") {
			status.textContent = "プレビューです（タスクの操作はできません）";
			return;
		}
		status.textContent = `${app.context.workspace} のタスクを開いています`;
		showParams(app.context.params ?? {});
		completeButton.disabled = false;

		completeButton.addEventListener("click", async () => {
			const minutes = Number(document.querySelector("#effort").value);
			if (!Number.isInteger(minutes) || minutes < 1) {
				status.textContent = "工数は 1 以上の整数（分）で入れてください";
				return;
			}
			completeButton.disabled = true;
			// 完了に成功すると KEELL がすぐにこの画面を閉じるので、表示は呼ぶ前に出しておく
			status.textContent = "タスクを完了しています…";
			try {
				await app.completeTask({ effortMinutes: minutes });
			} catch (error) {
				status.textContent = `完了できませんでした: ${error.message}`;
				completeButton.disabled = false;
			}
		});
	})
	.catch(() => {
		status.textContent = "KEELL のタスクから開いてください";
	});
