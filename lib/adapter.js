/**
 * DSH Host API 适配层（dsh-qbank）。
 *
 * 本插件所有 DSH 宿主接口调用都收在这个文件；lib/index.js 不直接写 ctx.*。
 * DSH 大版本升级时先改这里，业务模块（lines/scan/state/cnki）不动。
 */

/** 注册一个工具（tool 定义由调用方构造，绑定业务函数）。 */
export function registerTool(ctx, tool) {
  return ctx.tools.register(tool)
}

/** 注册 GUI 静态资源与 /api/* 的 prefix 路由，并随插件生命周期释放。 */
export function registerPrefixRoute(ctx, path, handler) {
  return ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path, handler }))
}

/** 可选注入 skills 服务；回调拿到 child 与一个只暴露 info/warn 的 logger。 */
export function injectSkills(ctx, handler) {
  return ctx.inject(['skills'], (child) => {
    const log = {
      info: (msg) => ctx.logger?.info?.(msg),
      warn: (msg) => ctx.logger?.warn?.(msg),
    }
    handler(child, log)
  })
}
