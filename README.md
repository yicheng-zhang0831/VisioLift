# VisioLift

> **2026 AI Vibe Coding 大赛**  
> 主办单位｜香港中文大学（深圳）人文社科学院跨文化交流学科部  
> **2026 AI Vibe Coding Competition**  
> Presented by the Division of Intercultural Communication, School of Humanities and Social Science, The Chinese University of Hong Kong, Shenzhen

---

## 中文

### 这是谁做的 / 解决什么问题

**作者：** 张亦成（Yicheng Zhang）｜学号 Student ID：123090838  

**AI 协作工具：** Cursor（本对话中的编码 Agent）  
**作品名：** VisioLift

港中深电梯偏慢、高峰易满。同学常常走到电梯厅后才发现不如走楼梯。VisioLift 帮你在**出发前**比较「走楼梯」与「等电梯」，并查看楼栋演示轿厢情况；图书馆还可打开公开平面图对照找路。

### 怎么使用

**线上演示：** https://yicheng-zhang0831.github.io/VisioLift/

1. 也可进入文件夹 `visiolift`，用静态服务器本地打开：
   ```bash
   python -m http.server 8877 --bind 127.0.0.1
   ```
2. 本地访问：`http://127.0.0.1:8877/`（若页面像旧版，在地址后加 `?v=…` 强制刷新。）
3. 右上角可切换 **中文 / EN**。

**做决定**
- 先选园区（上园 / 中园 / 下园），再选楼栋；或点「常用电梯」快捷（逸夫 C、图书馆、教学楼 B）。
- 调起点 / 终点楼层；选择 **常规** 或 **紧急** 模式。
- 查看建议与两侧估算时间。
- 若该楼在「电梯情况」中为满员（含大厅报况「满员」、演示还可乘为 0，或演示显示可能满员），做决定会**优先建议走楼梯**（勾选「不方便爬楼梯」除外，仍建议等电梯）。

**电梯情况**
- 浏览各楼演示人数、载重、大约还可乘、将停楼层。
- 大厅报况（较空 / 正常 / 满员）只改**本机**演示数据，并与「做决定」共用该楼的满员判断。
- 图书馆可「查看平面图」。
- 「增加电梯」：填写楼栋、园区、层数与基本信息，保存到本机 `localStorage`。
- 本机添加的电梯可在详情底部「删除电梯」（需确认）。内置楼栋不可删。

### 演示说明（请软读）

「电梯情况」里的人数、载重、还可乘人数与轿厢楼层为**演示数据**，会随时间变化，用于先看清界面；**不**声称来自摄像头或实时传感器。大厅报况可在本机微调。满员状态会影响到「做决定」的楼梯 / 电梯建议（见上）。之后若条件允许，可探索轿厢画面 + AI 估拥挤程度；本版先用演示数据与报况试交互。

### 模式与园区

| 模式 | 倾向 |
|------|------|
| **常规** | 偏省力；时间接近时优先等电梯 |
| **紧急** | 相等则等电梯；仅当楼梯明显更快，或电梯特别久时才走楼梯 |

园区划分见 `ZONES.txt`（中园暂空；教学楼 B、图书馆在下园）。

### 真实试用反馈 → 改动（≥2）

1. **第一位试用同学：** 希望「走楼梯还是等电梯」的建议更清楚、更好懂，不要绕。  
   **改动：** 收紧判定与展示——短理由文案、常规模式偏省力的阈值，以及两侧时间对照，让推荐一眼能懂。
2. **第二位试用同学：** 赶课时希望有「抢时间」选项，而不是一律偏省力。  
   **改动：** 增加 **常规 / 紧急** 出行模式切换，并分别校准判定规则。
3. **作者实地（图书馆 1→6）：** 楼梯约 2 分钟；平时电梯约 1 分 34 秒（含中途停靠）。  
   **改动：** 按实测校准楼梯秒数、等待、停靠与建议阈值（见 `app.js` 中 `ASSUMPTIONS`）。

### 主要文件

| 文件 | 说明 |
|------|------|
| `index.html` / `app.js` / `styles.css` | 前端（无框架） |
| `maps/` | 图书馆平面图与来源说明 |
| `assets/` | 校徽等公开标识素材与来源 |
| `ZONES.txt` | 园区楼栋对照 |
| `COLLABORATION.md` | 中英协作日志 |

---

## English

### Who / problem

**Author:** Yicheng Zhang (张亦成)｜Student ID：123090838  

**AI tools:** Cursor (coding agent in this project)  
**Product:** VisioLift

Elevators at CUHK-Shenzhen are often slow and crowded. Students walk to the lobby and then wish they had taken the stairs. VisioLift helps you decide **before you walk over**, and shows demo cabin status by building. The University Library includes a public floor plan for wayfinding.

### How to use

**Live demo:** https://yicheng-zhang0831.github.io/VisioLift/

1. Or open the `visiolift` folder and serve locally:
   ```bash
   python -m http.server 8877 --bind 127.0.0.1
   ```
2. Local URL: `http://127.0.0.1:8877/` (append `?v=…` if the browser shows a stale cache).
3. Toggle **中文 / EN** in the header.

**Decide** — pick a campus zone, then a building (or use Frequent shortcuts); set floors; choose **Normal** or **Emergency**; read the suggestion. If that building is **full** under Cabins (lobby report “Full”, remaining seats 0, or demo “likely full”), Decide **prefers the stairs** (unless mobility skips stairs, in which case it still recommends the elevator).  
**Cabins** — demo load / remaining space; lobby report nudges local demo only and shares fullness with Decide; Library floor plan; **Add elevator** saves on-device; custom entries can be deleted with confirm.

### Soft demo note

Cabin count, load, remaining space, and car floor are **demo data** for the interface. This build does not claim live cameras or sensors. Lobby reports adjust numbers on this device only. Fullness also feeds into the Decide recommendation (see above).

### Modes & zones

| Mode | Bias |
|------|------|
| **Normal** | Save effort; prefer the elevator when times are close |
| **Emergency** | If equal, take the elevator; stairs only when clearly faster, or when the elevator is especially long |

See `ZONES.txt` (Middle campus empty for now; Teaching B + Library are Lower campus).

### Real feedback → changes (≥2)

1. **First tester:** Wanted a clearer, more intuitive stairs-vs-elevator recommendation.  
   → Tightened the decision UX: short reason lines, Normal-mode effort bias, and side-by-side times so the suggestion reads at a glance.
2. **Second tester:** Needed a “rush” option, not always effort-first.  
   → Added **Normal / Emergency** trip modes with separate rules.
3. **Author field test (Library 1F→6F):** Stairs ~2 min; off-peak elevator ~1 min 34 sec with stops.  
   → Recalibrated `ASSUMPTIONS` in `app.js`.

### Key files

Same table as above: `index.html`, `app.js`, `styles.css`, `maps/`, `assets/`, `ZONES.txt`, `COLLABORATION.md`.
