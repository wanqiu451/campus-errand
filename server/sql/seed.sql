-- 校园快递代取与跑腿系统 演示数据
-- 所有姓名、学号、联系方式、地址和取件码均为虚构演示数据，不对应真实个人。
-- 演示账号使用公开测试口令 123456（仅保存 bcrypt 散列，仅供本地演示）。

USE campus_errand;
SET NAMES utf8mb4;

INSERT INTO users (id, username, password_hash, real_name, phone, student_no, role, status) VALUES
(1, 'admin', '$2a$10$pNfpR9OR8niQFSY0dOjMh.2atI//sP0N8HcJr5cEZFd4gnmrhM22m', '演示管理员', 'DEMO-ADMIN', NULL, 'admin', 1),
(2, 'student1', '$2a$10$pNfpR9OR8niQFSY0dOjMh.2atI//sP0N8HcJr5cEZFd4gnmrhM22m', '甲同学', 'DEMO-PHONE-001', 'DEMO-2026-001', 'student', 1),
(3, 'student2', '$2a$10$pNfpR9OR8niQFSY0dOjMh.2atI//sP0N8HcJr5cEZFd4gnmrhM22m', '乙同学', 'DEMO-PHONE-002', 'DEMO-2026-002', 'student', 1),
(4, 'student3', '$2a$10$pNfpR9OR8niQFSY0dOjMh.2atI//sP0N8HcJr5cEZFd4gnmrhM22m', '丙同学', 'DEMO-PHONE-003', 'DEMO-2026-003', 'student', 1),
(5, 'student4', '$2a$10$pNfpR9OR8niQFSY0dOjMh.2atI//sP0N8HcJr5cEZFd4gnmrhM22m', '丁同学', 'DEMO-PHONE-004', 'DEMO-2026-004', 'student', 1);

INSERT INTO task_types (id, name, icon, sort_order, status) VALUES
(1, '快递代取', 'Box', 1, 1),
(2, '代买代办', 'ShoppingCart', 2, 1),
(3, '代送物品', 'Van', 3, 1),
(4, '其他跑腿', 'MoreFilled', 4, 1);

-- 默认待接单任务的描述不填写取件码，取件码统一保存在 pickup_code 字段中。
INSERT INTO tasks
  (id, publisher_id, type_id, title, description, pickup_location, pickup_code, delivery_location,
   contact_name, contact_phone, reward, deadline, status, view_count, created_at)
VALUES
(1, 2, 1, '菜鸟驿站代取快递（两件）', '有两个中通快递，请帮忙取回并送到宿舍楼下。',
 '校门口菜鸟驿站', '8-3-1024', '3号宿舍楼502', '甲同学', 'DEMO-PHONE-001', 3.00,
 DATE_ADD(NOW(), INTERVAL 2 DAY), 'pending', 36, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(2, 3, 2, '帮买一份一食堂麻辣烫', '一份微辣麻辣烫，加宽粉和豆皮，打包送到宿舍。',
 '第一食堂二楼', NULL, '7号宿舍楼210', '乙同学', 'DEMO-PHONE-002', 2.00,
 DATE_ADD(NOW(), INTERVAL 1 DAY), 'pending', 21, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(3, 4, 1, '东门快递驿站代取大件包裹', '包裹较大，约 5 公斤，需要送到宿舍楼下。',
 '东门快递驿站', 'A12-6789', '5号宿舍楼318', '丙同学', 'DEMO-PHONE-003', 5.00,
 DATE_ADD(NOW(), INTERVAL 2 DAY), 'pending', 57, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(4, 5, 3, '帮忙送一份文件到图书馆', '一份课程设计资料，需在下午放学前送到图书馆三楼服务台。',
 '2号教学楼门口', NULL, '图书馆三楼', '丁同学', 'DEMO-PHONE-004', 4.00,
 DATE_ADD(NOW(), INTERVAL 1 DAY), 'pending', 12, DATE_SUB(NOW(), INTERVAL 4 HOUR)),
(5, 2, 4, '帮取一下打印店的文件', '已经打印好的课程报告，报手机号后四位即可领取。',
 '后街打印店', NULL, '6号宿舍楼101', '甲同学', 'DEMO-PHONE-001', 2.50,
 DATE_ADD(NOW(), INTERVAL 1 DAY), 'pending', 8, DATE_SUB(NOW(), INTERVAL 5 HOUR)),
(6, 3, 1, '顺丰快递代取（小件）', '顺丰小件一个，取件码 SF-4412，请送到 4 号宿舍楼。',
 '校门口顺丰点', 'SF-4412', '4号宿舍楼门口', '乙同学', 'DEMO-PHONE-002', 3.00,
 DATE_ADD(NOW(), INTERVAL 1 DAY), 'accepted', 19, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(7, 4, 2, '帮忙带一份早餐', '二食堂的豆浆和包子，送到 8 号宿舍楼。',
 '第二食堂', NULL, '8号宿舍楼', '丙同学', 'DEMO-PHONE-003', 2.00,
 DATE_ADD(NOW(), INTERVAL 1 DAY), 'accepted', 15, DATE_SUB(NOW(), INTERVAL 1 DAY)),
(8, 2, 1, '昨天帮取的中通快递', '中通快递两件，已提前联系驿站。',
 '校门口菜鸟驿站', 'ZT-2031', '3号宿舍楼502', '甲同学', 'DEMO-PHONE-001', 3.00,
 DATE_ADD(NOW(), INTERVAL 1 DAY), 'delivered', 28, DATE_SUB(NOW(), INTERVAL 2 DAY)),
(9, 3, 1, '帮取京东快递并送到宿舍', '京东自营快递，取件码 JD-7788。',
 '京东快递点', 'JD-7788', '7号宿舍楼210', '乙同学', 'DEMO-PHONE-002', 3.00,
 DATE_SUB(NOW(), INTERVAL 3 DAY), 'completed', 45, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(10, 5, 4, '帮忙排队取号', '想请人帮忙到行政楼排队取一个办事号码。',
 '行政楼一楼大厅', NULL, '行政楼一楼大厅', '丁同学', 'DEMO-PHONE-004', 6.00,
 DATE_SUB(NOW(), INTERVAL 1 DAY), 'cancelled', 5, DATE_SUB(NOW(), INTERVAL 2 DAY)),
(11, 4, 1, '圆通快递代取', '圆通小件，送到 5 号楼。',
 '东门快递驿站', 'YT-5566', '5号宿舍楼318', '丙同学', 'DEMO-PHONE-003', 3.50,
 DATE_ADD(NOW(), INTERVAL 3 DAY), 'pending', 9, DATE_SUB(NOW(), INTERVAL 10 MINUTE)),
(12, 2, 2, '便利店代买日用品', '洗衣液一瓶、抽纸两包、牙膏一支。',
 '校园生活超市', NULL, '3号宿舍楼502', '甲同学', 'DEMO-PHONE-001', 4.00,
 DATE_ADD(NOW(), INTERVAL 2 DAY), 'pending', 3, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
(13, 5, 1, '帮忙取一下菜鸟驿站快递', '取件码 CN-9901，小件快递。',
 '校门口菜鸟驿站', 'CN-9901', '2号宿舍楼305', '丁同学', 'DEMO-PHONE-004', 3.00,
 DATE_SUB(NOW(), INTERVAL 2 DAY), 'completed', 31, DATE_SUB(NOW(), INTERVAL 4 DAY));

INSERT INTO task_images (task_id, image_url, sort_order) VALUES
(1, '/uploads/seed/seed-1.jpg', 0),
(2, '/uploads/seed/seed-2.jpg', 0),
(3, '/uploads/seed/seed-3.jpg', 0),
(4, '/uploads/seed/seed-4.jpg', 0),
(5, '/uploads/seed/seed-5.jpg', 0),
(12, '/uploads/seed/seed-6.jpg', 0);

INSERT INTO orders
  (id, task_id, runner_id, status, accepted_at, delivered_at, completed_at, cancelled_at, cancel_reason, runner_remark)
VALUES
(1, 6, 4, 'accepted', DATE_SUB(NOW(), INTERVAL 3 HOUR), NULL, NULL, NULL, NULL, NULL),
(2, 7, 5, 'accepted', DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL, NULL, NULL, NULL, NULL),
(3, 8, 3, 'delivered', DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL, NULL, NULL, '已放至宿舍楼下阿姨处'),
(4, 9, 4, 'completed', DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), NULL, NULL, '已送达'),
(5, 13, 2, 'completed', DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), NULL, NULL, '已送达宿舍楼下');

INSERT INTO reviews (order_id, task_id, reviewer_id, reviewee_id, rating, content, created_at) VALUES
(4, 9, 3, 4, 5, '送达很及时，态度也很好！', DATE_SUB(NOW(), INTERVAL 2 DAY)),
(5, 13, 5, 2, 4, '准时送达，沟通顺畅。', DATE_SUB(NOW(), INTERVAL 1 DAY));
