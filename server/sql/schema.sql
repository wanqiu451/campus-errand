-- 校园快递代取与跑腿系统 建库脚本
-- 数据库：MySQL 8.0，字符集 utf8mb4
-- 注意：重复执行会重建表并清空已有数据，适合课程演示环境。
-- 演示名册（学号与姓名对应关系）保存在 server/data/students.json，
-- 其中数据全部为虚构示例，注册时由后端校验“一个学号只能注册一个账号”。

CREATE DATABASE IF NOT EXISTS campus_errand
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_general_ci;

USE campus_errand;
SET NAMES utf8mb4;

DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS task_images;
DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS task_types;
DROP TABLE IF EXISTS users;

-- 用户表：学生与管理员共用一张表，role 区分角色；禁用账号不删除，保留历史数据
CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户编号',
  username VARCHAR(20) NOT NULL COMMENT '登录用户名',
  password_hash VARCHAR(100) NOT NULL COMMENT 'bcrypt 密码散列',
  real_name VARCHAR(20) NOT NULL COMMENT '真实姓名',
  phone VARCHAR(20) NOT NULL COMMENT '手机号',
  student_no VARCHAR(30) DEFAULT NULL COMMENT '学号',
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student' COMMENT '角色',
  avatar VARCHAR(255) DEFAULT NULL COMMENT '头像地址',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '状态：1 正常，0 禁用',
  login_fail_count INT NOT NULL DEFAULT 0 COMMENT '连续登录失败次数',
  locked_until DATETIME DEFAULT NULL COMMENT '登录冻结截止时间',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_users_username (username),
  UNIQUE KEY uk_users_phone (phone),
  UNIQUE KEY uk_users_student_no (student_no),
  CONSTRAINT chk_users_student_no CHECK (role = 'admin' OR student_no IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='用户表';

-- 任务类型表：快递代取、代买代办、代送物品、其他跑腿
CREATE TABLE task_types (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '类型编号',
  name VARCHAR(20) NOT NULL COMMENT '类型名称',
  icon VARCHAR(50) DEFAULT NULL COMMENT '前端图标名称',
  sort_order INT NOT NULL DEFAULT 0 COMMENT '显示顺序',
  status TINYINT NOT NULL DEFAULT 1 COMMENT '状态：1 启用，0 停用',
  PRIMARY KEY (id),
  UNIQUE KEY uk_task_types_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='任务类型表';

-- 任务表：记录发布者发布的跑腿需求，status 与订单状态保持同步
CREATE TABLE tasks (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '任务编号',
  publisher_id INT UNSIGNED NOT NULL COMMENT '发布者编号',
  type_id TINYINT UNSIGNED NOT NULL COMMENT '任务类型编号',
  title VARCHAR(60) NOT NULL COMMENT '任务标题',
  description VARCHAR(500) NOT NULL COMMENT '任务描述',
  pickup_location VARCHAR(100) NOT NULL COMMENT '取件或购买地点',
  pickup_code VARCHAR(100) DEFAULT NULL COMMENT '取件码，接单后可见',
  delivery_location VARCHAR(100) NOT NULL COMMENT '送达地点',
  contact_name VARCHAR(20) NOT NULL COMMENT '联系人',
  contact_phone VARCHAR(20) NOT NULL COMMENT '联系电话',
  reward DECIMAL(8, 2) NOT NULL DEFAULT 0.00 COMMENT '酬金',
  deadline DATETIME NOT NULL COMMENT '截止时间',
  status ENUM('pending', 'accepted', 'delivered', 'completed', 'cancelled') NOT NULL DEFAULT 'pending' COMMENT '任务状态',
  view_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '浏览次数',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发布时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  KEY idx_tasks_status (status),
  KEY idx_tasks_type (type_id),
  KEY idx_tasks_publisher (publisher_id),
  KEY idx_tasks_created (created_at),
  KEY idx_tasks_deadline (deadline),
  CONSTRAINT fk_tasks_publisher FOREIGN KEY (publisher_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_tasks_type FOREIGN KEY (type_id) REFERENCES task_types (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_tasks_reward CHECK (reward >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='跑腿任务表';

-- 任务图片表：一条任务可以上传多张照片，与任务为一对多关系
CREATE TABLE task_images (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '图片编号',
  task_id INT UNSIGNED NOT NULL COMMENT '任务编号',
  image_url VARCHAR(255) NOT NULL COMMENT '图片地址',
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '展示顺序',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '上传时间',
  PRIMARY KEY (id),
  KEY idx_task_images_task (task_id),
  CONSTRAINT fk_task_images_task FOREIGN KEY (task_id) REFERENCES tasks (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='任务图片表';

-- 订单表：一个任务最多生成一条订单，task_id 唯一索引防止重复接单
CREATE TABLE orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '订单编号',
  task_id INT UNSIGNED NOT NULL COMMENT '任务编号',
  runner_id INT UNSIGNED NOT NULL COMMENT '接单人编号',
  status ENUM('accepted', 'delivered', 'completed', 'cancelled') NOT NULL DEFAULT 'accepted' COMMENT '订单状态',
  accepted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '接单时间',
  delivered_at DATETIME DEFAULT NULL COMMENT '送达时间',
  completed_at DATETIME DEFAULT NULL COMMENT '完成时间',
  cancelled_at DATETIME DEFAULT NULL COMMENT '取消时间',
  cancel_reason VARCHAR(200) DEFAULT NULL COMMENT '取消原因',
  runner_remark VARCHAR(200) DEFAULT NULL COMMENT '接单人备注',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_orders_task (task_id),
  KEY idx_orders_runner (runner_id),
  KEY idx_orders_status (status),
  CONSTRAINT fk_orders_task FOREIGN KEY (task_id) REFERENCES tasks (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_orders_runner FOREIGN KEY (runner_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='接单订单表';

-- 评价表：发布者对已完成订单评价接单人，一条订单只能评价一次
CREATE TABLE reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '评价编号',
  order_id INT UNSIGNED NOT NULL COMMENT '订单编号',
  task_id INT UNSIGNED NOT NULL COMMENT '任务编号',
  reviewer_id INT UNSIGNED NOT NULL COMMENT '评价人编号',
  reviewee_id INT UNSIGNED NOT NULL COMMENT '被评价人编号',
  rating TINYINT UNSIGNED NOT NULL COMMENT '评分 1-5',
  content VARCHAR(300) DEFAULT NULL COMMENT '评价内容',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '评价时间',
  PRIMARY KEY (id),
  UNIQUE KEY uk_reviews_order (order_id),
  KEY idx_reviews_reviewee (reviewee_id),
  KEY idx_reviews_task (task_id),
  CONSTRAINT fk_reviews_order FOREIGN KEY (order_id) REFERENCES orders (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_task FOREIGN KEY (task_id) REFERENCES tasks (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_reviewer FOREIGN KEY (reviewer_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_reviews_reviewee FOREIGN KEY (reviewee_id) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='订单评价表';
