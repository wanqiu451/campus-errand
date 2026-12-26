# 校园快递代取与跑腿系统

基于 **Node.js + Express + MySQL + Vue 3** 的校园跑腿任务平台。游客可以浏览任务大厅和任务详情，敏感信息由后端统一脱敏；学生可以发布快递代取、代买代办、代送物品等任务，其他同学可以接单、送达并获得评价；管理员可以在后台查看运营数据并管理用户、任务和订单。

> 这是面向公开演示的脱敏版本：名册、用户、联系方式、地址和任务数据均为虚构示例。演示账号与安全约定见 [SECURITY.md](SECURITY.md)。

![任务大厅游客视图](docs/preview-home.png)

## 功能

| 模块 | 功能 |
| --- | --- |
| 账号 | 注册、登录、退出、资料维护、修改密码；支持用户名或手机号登录；连续 3 次登录失败冻结 15 分钟 |
| 名册校验 | 姓名与学号需匹配演示名册，一个学号只能注册一个账号；密码使用 bcrypt 散列 |
| 任务大厅 | 按状态、类型、关键词筛选与分页；游客可浏览，但看不到完整姓名、联系方式、门牌号、取件码和任务图片 |
| 发布任务 | 选择类型、填写取送地点、酬金与截止时间，支持最多 6 张图片上传；可编辑或取消待接单任务 |
| 接单与订单 | 行锁与唯一索引防止重复接单；接单人标记送达，发布者确认完成或取消订单；完成后可评分评价 |
| 管理后台 | 运营统计、用户管理、任务管理、订单管理；管理员不能发布任务和接单 |
| 响应式界面 | 桌面端与移动端布局，适配任务卡片、表格、底部导航和表单 |

## 技术栈

- **前端：** Vue 3、Vue Router、Element Plus、Axios、Vite
- **后端：** Node.js 18+、Express 4、mysql2、bcryptjs、jsonwebtoken、multer、dotenv
- **数据库：** MySQL 8.0 或 9.x（InnoDB、utf8mb4）
- **认证：** JWT + bcrypt 密码散列

## 目录结构

```text
.
├─ client/
│  ├─ scripts/                 构建前清理脚本
│  ├─ src/
│  │  ├─ api/                  请求封装
│  │  ├─ components/           公共组件
│  │  ├─ router/               路由与登录守卫
│  │  ├─ store/                登录状态
│  │  ├─ utils/                格式化与弹窗工具
│  │  └─ views/                页面
│  ├─ index.html
│  ├─ package.json
│  └─ vite.config.js
├─ server/
│  ├─ config/                  数据库连接池
│  ├─ controllers/             业务控制器
│  ├─ data/students.json       虚构演示名册
│  ├─ middlewares/             鉴权、上传、错误处理
│  ├─ models/                  SQL 模型与名册校验
│  ├─ routes/                  REST API 路由
│  ├─ scripts/                 初始化与接口测试
│  ├─ sql/                     建库脚本与演示数据
│  ├─ uploads/seed/            演示任务图片
│  ├─ utils/                   JWT、校验与游客脱敏
│  ├─ .env.example             环境变量模板（不含真实凭据）
│  ├─ app.js
│  └─ package.json
├─ docs/
│  └─ preview-home.png         脱敏版界面预览（游客视图）
├─ .gitattributes
├─ .gitignore
├─ README.md
└─ SECURITY.md
```

`node_modules/`、`client/dist/`、`server/.env` 和运行期间上传的图片属于本地内容，不纳入 Git。首次获取代码后按下面的步骤安装、配置和构建。

## 本地运行

### 1. 环境要求

- Node.js 18 及以上，npm
- MySQL 8.0 或 9.x，已启动且可使用账号连接

### 2. 安装后端依赖并配置环境变量

```powershell
cd server
npm ci
Copy-Item .env.example .env
```

编辑 `server/.env`，填写 `DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASS`、`DB_NAME`。`.env.example` 中的数据库账号和密码只是占位符。

`JWT_SECRET` 必须填写至少 32 位的随机字符串，可在本机生成：

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

`server/.env` 已被 `.gitignore` 排除，不要强制加入 Git。

### 3. 初始化演示数据库

确认 MySQL 正在运行，然后在 `server` 目录执行：

```powershell
npm run init-db
```

该命令会创建 `campus_errand` 数据库，重建 6 张表并导入演示数据。**它会清空同名数据库中已有的表，请只对本项目的专用演示库执行。**

### 4. 安装前端依赖并构建

回到仓库根目录，另开一个终端执行：

```powershell
cd client
npm ci
npm run build
```

构建产物写入 `client/dist/`，由后端作为静态资源托管。该目录不需要提交到 Git。

### 5. 启动

回到仓库根目录，然后执行：

```powershell
cd server
npm start
```

浏览器访问 <http://127.0.0.1:3000>。按 `Ctrl+C` 停止服务。

### 前端开发模式（可选）

保持后端运行，回到仓库根目录另开一个终端执行：

```powershell
cd client
npm run dev
```

打开 <http://127.0.0.1:5173>。Vite 会把 `/api` 和 `/uploads` 代理到 `http://127.0.0.1:3000`。

## 演示账号

以下账号仅用于本地演示，账号、姓名和学号都是虚构的；口令是项目故意公开的测试值，不是真实凭据。

| 用户名 | 角色 | 姓名 | 学号 | 公开测试口令 |
| --- | --- | --- | --- | --- |
| `admin` | 管理员 | 演示管理员 | — | `123456` |
| `student1` | 学生 | 甲同学 | `DEMO-2026-001` | `123456` |
| `student2` | 学生 | 乙同学 | `DEMO-2026-002` | `123456` |
| `student3` | 学生 | 丙同学 | `DEMO-2026-003` | `123456` |
| `student4` | 学生 | 丁同学 | `DEMO-2026-004` | `123456` |

演示名册还预留了 `DEMO-2026-005` 至 `DEMO-2026-008`（戊同学至辛同学），用于体验注册流程。注册时请使用与名册一致的姓名与学号，并只填写虚构测试信息。预置演示用户的电话字段为 `DEMO-PHONE-*` 占位值；如需在个人中心保存资料，请输入符合页面校验格式的虚构测试号码。

## 测试

后端运行且数据库为初始演示数据时，在 `server` 目录执行：

```powershell
npm test
```

四个接口测试脚本分别覆盖：

- `scripts/account-test.js`：学号必填、演示名册校验、一人一账号、手机号/用户名登录、失败冻结与管理员限制。
- `scripts/guest-test.js`：游客列表与详情脱敏、图片隐藏、响应不含完整手机号与取件码、游客不能接单。
- `scripts/negative-test.js`：接自己任务、重复接单、越权操作、未完成评价、重复评价、取消后重新接单与参数化查询。
- `scripts/smoke-test.js`：登录、接单、送达、确认完成、评价、后台统计和删除订单的主流程。

测试会修改演示数据；结束后可再次执行 `npm run init-db` 恢复初始状态。

## 安全设计

- 密码使用 bcrypt 散列存储；JWT 密钥只来自环境变量，没有硬编码备用值。
- 数据库访问使用 `mysql2` 参数化查询，写操作按登录状态、角色、归属和订单状态校验。
- 接单使用行锁与 `orders.task_id` 唯一索引；评价使用 `reviews.order_id` 唯一索引，关键状态流转放在事务中。
- 游客视图由后端脱敏：不返回任务图片，取件码和完整联系电话置空，并遮盖姓名、门牌号及正文中的手机号/取件码。
- 默认监听 `127.0.0.1`，只在本机开发环境使用；如需部署，请在反向代理后配置 HTTPS、强随机 JWT 密钥、独立数据库账号和访问控制，并替换所有演示账号与虚构名册。

更多说明见 [SECURITY.md](SECURITY.md)。
