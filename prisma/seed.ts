import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const adapter = new PrismaBetterSqlite3({
  url: process.env.DATABASE_URL?.replace("file:", "") || "./dev.db",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // Clean up existing data
  await prisma.aiGenerationLog.deleteMany();
  await prisma.dailyReportIssue.deleteMany();
  await prisma.dailyReport.deleteMany();
  await prisma.issueActivity.deleteMany();
  await prisma.issueComment.deleteMany();
  await prisma.issueUpdate.deleteMany();
  await prisma.issueTag.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.membership.deleteMany();
  await prisma.aiProvider.deleteMany();
  await prisma.user.deleteMany();
  await prisma.workspace.deleteMany();

  // Create default workspace
  const workspace = await prisma.workspace.create({
    data: {
      id: "ws-default",
      name: "默认工作空间",
      slug: "default",
    },
  });

  // Create users
  const admin = await prisma.user.create({
    data: {
      id: "user-admin",
      name: "陈管理",
      email: "admin@example.com",
      avatar: "👨‍💼",
      role: "admin",
    },
  });

  const manager = await prisma.user.create({
    data: {
      id: "user-manager",
      name: "王经理",
      email: "manager@example.com",
      avatar: "👩‍💻",
      role: "manager",
    },
  });

  const member1 = await prisma.user.create({
    data: {
      id: "user-member1",
      name: "张开发",
      email: "zhang@example.com",
      avatar: "👨‍🔧",
      role: "member",
    },
  });

  const member2 = await prisma.user.create({
    data: {
      id: "user-member2",
      name: "李设计",
      email: "li@example.com",
      avatar: "👩‍🎨",
      role: "member",
    },
  });

  // Create memberships
  for (const userId of [admin.id, manager.id, member1.id, member2.id]) {
    await prisma.membership.create({
      data: {
        userId,
        workspaceId: workspace.id,
        role: userId === admin.id ? "admin" : userId === manager.id ? "manager" : "member",
      },
    });
  }

  // Create tags
  const tagFrontend = await prisma.tag.create({
    data: { id: "tag-frontend", workspaceId: workspace.id, name: "前端", color: "#3B82F6" },
  });
  const tagBackend = await prisma.tag.create({
    data: { id: "tag-backend", workspaceId: workspace.id, name: "后端", color: "#10B981" },
  });
  const tagDesign = await prisma.tag.create({
    data: { id: "tag-design", workspaceId: workspace.id, name: "设计", color: "#F59E0B" },
  });
  const tagBug = await prisma.tag.create({
    data: { id: "tag-bug", workspaceId: workspace.id, name: "Bug", color: "#EF4444" },
  });
  const tagFeature = await prisma.tag.create({
    data: { id: "tag-feature", workspaceId: workspace.id, name: "新功能", color: "#8B5CF6" },
  });

  const today = new Date().toISOString().split("T")[0];

  // Create issues
  const issue1 = await prisma.issue.create({
    data: {
      id: "issue-1",
      workspaceId: workspace.id,
      title: "登录页面改版",
      description: "重新设计登录页面，支持手机号+验证码登录，优化移动端体验",
      status: "in_progress",
      priority: "high",
      creatorId: manager.id,
      assigneeId: member1.id,
      plannedDate: today,
      dueDate: today,
    },
  });

  const issue2 = await prisma.issue.create({
    data: {
      id: "issue-2",
      workspaceId: workspace.id,
      title: "API 接口性能优化",
      description: "用户列表接口响应时间从 2s 优化到 500ms 以内，需要加缓存层",
      status: "blocked",
      priority: "urgent",
      creatorId: admin.id,
      assigneeId: member1.id,
      plannedDate: today,
      dueDate: today,
      blockedReason: "等待 DBA 审批索引变更方案",
    },
  });

  const issue3 = await prisma.issue.create({
    data: {
      id: "issue-3",
      workspaceId: workspace.id,
      title: "设计系统组件库更新",
      description: "更新 Button、Input、Modal 组件到 v2 设计规范",
      status: "todo",
      priority: "medium",
      creatorId: manager.id,
      assigneeId: member2.id,
      plannedDate: today,
      dueDate: today,
    },
  });

  const issue4 = await prisma.issue.create({
    data: {
      id: "issue-4",
      workspaceId: workspace.id,
      title: "用户反馈表单开发",
      description: "开发用户反馈收集表单，支持文字+截图提交",
      status: "done",
      priority: "medium",
      creatorId: manager.id,
      assigneeId: member1.id,
      plannedDate: today,
      completedAt: new Date(),
    },
  });

  const issue5 = await prisma.issue.create({
    data: {
      id: "issue-5",
      workspaceId: workspace.id,
      title: "首页 Banner 动效设计",
      description: "为首页营销 Banner 添加入场动画和交互效果",
      status: "todo",
      priority: "low",
      creatorId: member2.id,
      assigneeId: member2.id,
    },
  });

  const issue6 = await prisma.issue.create({
    data: {
      id: "issue-6",
      workspaceId: workspace.id,
      title: "修复移动端菜单溢出问题",
      description: "在 iPhone SE 上导航菜单文字溢出屏幕",
      status: "in_progress",
      priority: "high",
      creatorId: member1.id,
      assigneeId: member2.id,
      plannedDate: today,
    },
  });

  const issue7 = await prisma.issue.create({
    data: {
      id: "issue-7",
      workspaceId: workspace.id,
      title: "日报自动生成功能",
      description: "基于用户当日 issue 进度自动生成日报草稿",
      status: "todo",
      priority: "high",
      creatorId: admin.id,
      assigneeId: member1.id,
    },
  });

  const issue8 = await prisma.issue.create({
    data: {
      id: "issue-8",
      workspaceId: workspace.id,
      title: "团队周报模板",
      description: "设计团队周报模板，支持从日报自动汇总",
      status: "done",
      priority: "low",
      creatorId: manager.id,
      assigneeId: manager.id,
      completedAt: new Date(),
    },
  });

  // Add tags to issues
  await prisma.issueTag.createMany({
    data: [
      { issueId: issue1.id, tagId: tagFrontend.id },
      { issueId: issue1.id, tagId: tagFeature.id },
      { issueId: issue2.id, tagId: tagBackend.id },
      { issueId: issue2.id, tagId: tagBug.id },
      { issueId: issue3.id, tagId: tagDesign.id },
      { issueId: issue3.id, tagId: tagFrontend.id },
      { issueId: issue4.id, tagId: tagFrontend.id },
      { issueId: issue4.id, tagId: tagFeature.id },
      { issueId: issue5.id, tagId: tagDesign.id },
      { issueId: issue6.id, tagId: tagBug.id },
      { issueId: issue6.id, tagId: tagFrontend.id },
      { issueId: issue7.id, tagId: tagFeature.id },
      { issueId: issue7.id, tagId: tagBackend.id },
      { issueId: issue8.id, tagId: tagFeature.id },
    ],
  });

  // Add issue updates (progress)
  await prisma.issueUpdate.createMany({
    data: [
      {
        issueId: issue1.id,
        userId: member1.id,
        content: "完成表单校验逻辑，支持手机号和邮箱格式",
        updateDate: today,
      },
      {
        issueId: issue1.id,
        userId: member1.id,
        content: "修复移动端输入框间距问题",
        updateDate: today,
      },
      {
        issueId: issue4.id,
        userId: member1.id,
        content: "反馈表单开发完成，已提交测试验收",
        updateDate: today,
      },
      {
        issueId: issue6.id,
        userId: member2.id,
        content: "定位到 overflow 问题在小屏幕设备上复现",
        updateDate: today,
      },
    ],
  });

  // Add comments
  await prisma.issueComment.createMany({
    data: [
      {
        issueId: issue1.id,
        userId: manager.id,
        content: "移动端体验是重点，请确保在 375px 宽度下正常显示",
      },
      {
        issueId: issue2.id,
        userId: admin.id,
        content: "DBA 反馈索引方案需要调整，预计明天给反馈",
      },
      {
        issueId: issue4.id,
        userId: manager.id,
        content: "已提交给测试验收，功能正常",
      },
    ],
  });

  // Add activities
  await prisma.issueActivity.createMany({
    data: [
      { issueId: issue1.id, userId: manager.id, action: "created", detail: "{}" },
      { issueId: issue1.id, userId: manager.id, action: "assigned", detail: JSON.stringify({ assigneeId: member1.id }) },
      { issueId: issue1.id, userId: member1.id, action: "status_changed", detail: JSON.stringify({ from: "todo", to: "in_progress" }) },
      { issueId: issue2.id, userId: admin.id, action: "created", detail: "{}" },
      { issueId: issue2.id, userId: member1.id, action: "status_changed", detail: JSON.stringify({ from: "in_progress", to: "blocked" }) },
      { issueId: issue4.id, userId: member1.id, action: "status_changed", detail: JSON.stringify({ from: "in_progress", to: "done" }) },
      { issueId: issue6.id, userId: member2.id, action: "status_changed", detail: JSON.stringify({ from: "todo", to: "in_progress" }) },
      { issueId: issue8.id, userId: manager.id, action: "status_changed", detail: JSON.stringify({ from: "in_progress", to: "done" }) },
    ],
  });

  console.log("✅ Seed data created successfully!");
  console.log(`  Workspace: ${workspace.name}`);
  console.log(`  Users: ${admin.name}, ${manager.name}, ${member1.name}, ${member2.name}`);
  console.log(`  Issues: 8 issues across 4 statuses`);
  console.log(`  Tags: ${[tagFrontend, tagBackend, tagDesign, tagBug, tagFeature].map(t => t.name).join(", ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
