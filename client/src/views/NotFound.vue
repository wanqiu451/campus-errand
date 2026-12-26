<template>
  <el-result icon="warning" title="404" sub-title="页面不存在或已被移动">
    <template #extra>
      <el-button type="primary" round @click="$router.push('/')">返回任务大厅</el-button>
    </template>
  </el-result>
</template>
