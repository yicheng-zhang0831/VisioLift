# VisioLift 协作日志 / Collaboration Log

**作者 Author：** 张亦成（Yicheng Zhang）｜学号 Student ID：123090838  

**AI 工具 AI tools：** Cursor（编码 Agent / coding agent）  
**赛事 Competition：** 2026 AI Vibe Coding 大赛 · 港中深人文社科学院跨文化交流学科部  

本文按日期记录人机协作迭代。中英对照。  
Dated human–AI iterations. Chinese + English.

---

## 2025-12-05

### 中文

- **选题：** 张亦成提出校园电梯慢、易满员、位置不清的痛点；参考本人相关课程论文思路，但**产品文案不提及论文**。
- **方案：** 与 Cursor Agent 讨论可行范围——完整摄像头 + AI 满员识别当晚做不到，改为「做决定估算 + 演示轿厢界面」，并为后续摄像头方案留软性 foreshadow。
- **交付：** 第一版静态网页（HTML / CSS / JS）、中英双语、本地可开。

### English

- **Topic:** Yicheng framed the campus elevator problem (slow, full, hard to find). Course paper used as private reference only — **not cited in the product UI**.
- **Scope:** Agreed with Cursor that full camera + AI crowding was out of reach for the deadline; shipped decide-estimate + demo cabin UI, with soft future-facing copy.
- **Ship:** First static bilingual web build.

---

## 2026-12-06（白天 / daytime）

### 中文

- 本地静态服务与端口排查（避开冲突，固定试用 `127.0.0.1:8877` + 缓存参数）。
- 楼栋命名与层数贴合港中深：逸夫 C / F、思廷 B 等；书院约 10 层，教学楼 / 图书馆 / 道远约 6 层。
- **软化演示文案：** 不写「没有摄像头 / 没有传感器」等硬否定；标明演示数据 + 本机大厅报况。
- 增加「大约还可乘」、大厅报况按钮；About 中写清可探索的后续方向。
- **实地校准：** 图书馆 1→6 楼梯 / 电梯计时，写入 `ASSUMPTIONS`。
- 常规模式阈值按试用体感调整（约 30 秒内偏电梯）。

### English

- Local static serving and port fixes (`127.0.0.1:8877` + cache-bust).
- Building names / max floors aligned to CUHK-SZ.
- Softened demo copy (no hard “no camera / no sensors”); lobby report + remaining capacity.
- Field calibration from Library 1F→6F into `ASSUMPTIONS`.
- Normal-mode effort margin tuned from tryouts (~30s prefer elevator).

---

## 2026-12-06（傍晚试用反馈 / evening tryouts）

### 中文

1. **第一位试用同学反馈：** 「走楼梯还是等电梯」的建议不够直观，希望更清楚。  
   **协作改动：** 收紧推荐展示与常规阈值；理由改为短句；两侧时间对照，让建议更好懂。
2. **第二位试用同学反馈：** 需要「赶时间」的 **紧急模式**。  
   **协作改动：** Cursor 实现 **常规 / 紧急** 切换；后续按新规则迭代（相等→电梯；楼梯明显更快或电梯过久→楼梯），并去掉冗长时间差说明，只留短理由。
3. UI 细化：图书馆公开平面图、去掉楼层快捷 chips、主页弱化赛事页脚（About 保留署名）、平面图按钮改到标题旁、「增加电梯」真实表单 + `localStorage`、可删除本机电梯、中文输入法组字修复、园区上 / 中 / 下与常用电梯、校徽顶栏等——均由张亦成提需求，Cursor Agent 实现并本机验证。

### English

1. **First tester:** stairs-vs-elevator advice felt unclear → tighter Normal recommendation UX, short reason lines, side-by-side times.
2. **Second tester:** wanted **Emergency** rush mode → **Normal / Emergency** (rules refined; short reasons only).
3. Further UI/product passes (Library floor plan, presets removed, map UX, add/delete elevator, IME fix, zones + frequent shortcuts, CUHK-SZ crest header) — requirements from Yicheng, implementation by Cursor, verified locally.

---

## 文档与提交 / Docs & submission

| 日期 Date | 内容 Item |
|-----------|-----------|
| 2026-12-06 | 撰写双语 `README.md` 与本 `COLLABORATION.md` / Bilingual README + this collaboration log |

**说明 Note：** 演示数据口径、园区表见 `README.md`、`ZONES.txt`；平面图与校徽来源见 `maps/SOURCES.txt`、`assets/SOURCES.txt`。

---

## 角色分工小结 / Roles

| 角色 Role | 工作 Work |
|-----------|-----------|
| **张亦成（123090838）** | 选题、实地体验、试用同学组织、需求拍板、文案口径、提交材料 |
| **Cursor Agent** | 架构与前端实现、校准常量改写、双语 UI、本地验证协助、文档起草 |

人机协作：人定问题与验收标准，AI 加速实现与迭代；最终决策与署名归作者。  
Human sets the problem and acceptance bar; AI accelerates build and iteration; authorship stays with Yicheng Zhang (Student ID 123090838).
