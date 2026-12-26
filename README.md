# Boom

第三人稱 3D 手勢施法競技場。建議使用桌面版 Chrome 或 Edge。

## 啟動

```sh
npm ci
npm start
```

在同一台電腦開啟 **http://localhost:3000**。從其他裝置開啟時，請用 HTTPS 網址，攝影機權限需要安全來源。首次安裝需要網路，安裝後 Three.js、Pyodide、MediaPipe WASM 和手部追蹤模型均由本機遊戲伺服器提供。開啟網頁後，Python 遊戲核心透過 Pyodide 在瀏覽器內執行。攝影機影像也留在瀏覽器。

## 操作

1. 從主畫面開啟「技能裝備」，查看各類技能的手勢與傷害。可裝備六招普通技能（1～6）和一招大招（7），設定會保存在目前瀏覽器。
2. 點「開啟攝影機練習」，允許瀏覽器使用攝影機。在追蹤區確認手勢與下一步。
3. 進入競技場後用 WASD 移動、從可見敵人最多的方向選取目標並持續跟隨，Q／E 手動切換目標、空白鍵跳躍與二段跳、Shift 閃避、P 暫停。讓手掌完整入鏡，短暫停住每個手勢。也可以用數字鍵施放對應欄位的技能。場上沒有敵人時可以用滑鼠轉向。點一下遊戲畫面可重新請求鎖定。

欄位 1～6 依序使用 V 字、握拳、張掌、捏合、伸食指、比讚。大招先伸三指再張掌。換欄位不影響傷害或特效。投射物會輔助鎖定準星附近的守衛，落點型技能會打向瞄準的敵人或地面。擊敗當前關卡的所有守衛即可過關。

## 遊戲核心

- `python/enemies.py` 和 `python/encounters.py` 管理敵人決策、攻擊、投射物判定與關卡敵人配置。
- `python/physics.py` 處理角色移動、二段跳、閃避、傳送與障礙物碰撞。
- `python/game_state.py` 管理對局狀態、生命、護盾、冷卻、施法佇列、訓練木樁統計及裝備規則。
- `python/spell_data.py` 定義技能與原始威力參數。欄位手勢由 `src/gestures.js` 定義。金、木、水、火、土各 10 招，木系包含風與毒。空間與混沌共用一個分類。一般特殊技能、異界招式與大招的戰鬥規則分別由 `standard_combat.py`、`ability_casts.py` 和 `src/ultimates.js` 執行。
- `python/spell_timing.py` 提供傷害與演出共用時序。`presentation.py` 計算角色姿勢、儀式特效、飛矢、碎石和毒雨的關鍵畫面。`model_config.py` 提供場地造型與關卡配置。
- 瀏覽器端 JavaScript 負責 Three.js 網格、材質、Shader、UI、輸入與手勢辨識。部分既有自寫特效的繪製與動畫仍在 JavaScript，00GameDevs 特效共用相同的渲染程式，各自保留預設參數。隕石和地面冰凍使用獨立的渲染程式。

## 驗證

```sh
npm test
PYTHONPATH=python python3 -m unittest discover -s test -p "test_*.py"
```

## 素材來源

火球、烈焰環與隕星使用 Kenney Particle Pack 的 `flame_04.png`，[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。[Kenney 官方素材頁](https://kenney.nl/assets/particle-pack)
