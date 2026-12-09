/**
 * @file vite.config.ts
 * @description HrsWeb 前端构建配置（Vite）：开发/生产构建、路径别名、产物分块与 Tailwind 等。
 * @author gaocangxiong <Lensgcx@163.com>
 */

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from 'node:fs'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'
import { fileURLToPath } from 'node:url'
import { createSystemDevProxy } from './scripts/systemDevProxy'
import { createDevHmrErrorFilterPlugin } from './scripts/devHmrErrorFilter'

const frontendDir = __dirname
const repoRoot = path.resolve(frontendDir, '../..')
const packageJson = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf-8'),
) as { version?: string }
const buildTime = new Date().toISOString()
const placeholderVersion = '0.0.0'

const buildInputFiles = [
  'package.json',
  'package-lock.json',
  'vite.config.ts',
  'scripts/systemDevProxy.ts',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'eslint.config.js',
  'postcss.config.js',
  'tailwind.config.js',
  'index.html',
]
const buildInputDirectories = ['src', 'public']

const collectFiles = (root: string): string[] => {
  if (!existsSync(root)) {
    return []
  }

  return readdirSync(root, { withFileTypes: true })
    .sort((left, right) => left.name < right.name ? -1 : left.name > right.name ? 1 : 0)
    .flatMap((entry) => {
      const entryPath = path.join(root, entry.name)
      return entry.isDirectory() ? collectFiles(entryPath) : [entryPath]
    })
}

const createSourceFingerprint = () => {
  const inputPaths = [
    ...buildInputFiles.map((fileName) => path.join(frontendDir, fileName)),
    ...buildInputDirectories.flatMap((directoryName) => collectFiles(path.join(frontendDir, directoryName))),
  ]
    .filter((inputPath) => existsSync(inputPath))
    .sort((left, right) => {
      const leftRelative = path.relative(frontendDir, left).replace(/\\/g, '/')
      const rightRelative = path.relative(frontendDir, right).replace(/\\/g, '/')
      return leftRelative < rightRelative ? -1 : leftRelative > rightRelative ? 1 : 0
    })

  const hash = createHash('sha256')
  inputPaths.forEach((inputPath) => {
    hash.update(path.relative(frontendDir, inputPath).replace(/\\/g, '/'))
    hash.update('\0')
    hash.update(readFileSync(inputPath))
    hash.update('\0')
  })
  return hash.digest('hex')
}

const runGit = (args: string[]) => {
  try {
    return execFileSync('git', args, {
      cwd: repoRoot,
      encoding: 'utf-8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return ''
  }
}

const normalizeVersion = (value?: string) => {
  const normalized = value?.trim() ?? ''
  return normalized.replace(/^v(?=\d)/, '')
}

export const resolveAppRevision = ({
  explicitRevision,
  checkedOutRevision,
  workflowRevision,
}: {
  explicitRevision?: string
  checkedOutRevision?: string
  workflowRevision?: string
}) => (
  explicitRevision?.trim()
  || checkedOutRevision?.trim()
  || workflowRevision?.trim()
  || 'unknown'
)

const releaseVersion = normalizeVersion(
  process.env.HRS_WEB_VERSION
  || process.env.RELEASE_TAG
  || (process.env.GITHUB_REF_TYPE === 'tag' ? process.env.GITHUB_REF_NAME : ''),
)
const packageVersion = normalizeVersion(packageJson.version)
const gitDescription = normalizeVersion(runGit(['describe', '--tags', '--always', '--dirty']))
const appVersion = releaseVersion
  || (packageVersion !== placeholderVersion ? packageVersion : '')
  || gitDescription
  || placeholderVersion
const appRevision = resolveAppRevision({
  explicitRevision: process.env.HRS_WEB_REVISION,
  checkedOutRevision: runGit(['rev-parse', '--short=12', 'HEAD']),
  workflowRevision: process.env.GITHUB_SHA,
})
const sourceFingerprint = createSourceFingerprint()

const buildMetadataPlugin = (): Plugin => ({
  name: 'hrs-build-metadata',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'build-info.json',
      source: `${JSON.stringify({
        schemaVersion: 1,
        version: appVersion,
        revision: appRevision,
        buildTime,
        sourceFingerprint,
      }, null, 2)}\n`,
    })
  },
})

const vendorChunkByPackage: Record<string, string> = {
  react: 'vendor-react',
  'react-dom': 'vendor-react',
  scheduler: 'vendor-react',
  'react-router': 'vendor-router',
  'react-router-dom': 'vendor-router',
  motion: 'vendor-motion',
  'framer-motion': 'vendor-motion',
  'motion-dom': 'vendor-motion',
  'motion-utils': 'vendor-motion',
  'lucide-react': 'vendor-icons',
  recharts: 'vendor-charts',
  'victory-vendor': 'vendor-charts',
  '@reduxjs/toolkit': 'vendor-charts',
  'decimal.js-light': 'vendor-charts',
  'es-toolkit': 'vendor-charts',
  eventemitter3: 'vendor-charts',
  immer: 'vendor-charts',
  'react-redux': 'vendor-charts',
  reselect: 'vendor-charts',
  'tiny-invariant': 'vendor-charts',
  'use-sync-external-store': 'vendor-charts',
  // Markdown renderer dependencies that are not covered by prefix rules below.
  'react-markdown': 'vendor-markdown',
  unified: 'vendor-markdown',
  vfile: 'vendor-markdown',
  'remove-markdown': 'vendor-markdown',
  bail: 'vendor-markdown',
  'comma-separated-tokens': 'vendor-markdown',
  'decode-named-character-reference': 'vendor-markdown',
  devlop: 'vendor-markdown',
  'html-url-attributes': 'vendor-markdown',
  'property-information': 'vendor-markdown',
  'space-separated-tokens': 'vendor-markdown',
  'trim-lines': 'vendor-markdown',
  'vfile-message': 'vendor-markdown',
}

const vendorChunkByPackagePrefix: Array<[string, string]> = [
  ['d3-', 'vendor-charts'],
  ['remark-', 'vendor-markdown'],
  ['micromark', 'vendor-markdown'],
  ['mdast-util-', 'vendor-markdown'],
  ['hast-util-', 'vendor-markdown'],
  ['unist-util-', 'vendor-markdown'],
]

const getVendorPackageName = (id: string): string | undefined => {
  const normalizedId = id.replace(/\\/g, '/')
  const marker = '/node_modules/'
  const markerIndex = normalizedId.lastIndexOf(marker)
  if (markerIndex === -1) {
    return undefined
  }

  const packagePath = normalizedId.slice(markerIndex + marker.length)
  const [firstSegment, secondSegment] = packagePath.split('/')
  if (!firstSegment) {
    return undefined
  }

  if (firstSegment.startsWith('@')) {
    return secondSegment ? `${firstSegment}/${secondSegment}` : undefined
  }

  return firstSegment
}

const getVendorChunkName = (id: string): string | undefined => {
  const packageName = getVendorPackageName(id)
  if (!packageName) {
    return undefined
  }

  return (
    vendorChunkByPackage[packageName]
    ?? vendorChunkByPackagePrefix.find(([prefix]) => packageName.startsWith(prefix))?.[1]
    ?? 'vendor'
  )
}

// 直通静态资源插件：apps/hrs-web/public 下不参与打包的第三方资源（universe 星系背景、
// stocks.index.json、vite.svg）需归入构建产物的 dist-web/static/ 子目录。
// - build：Vite 默认把 public/* 原样复制到 outDir 根，closeBundle 阶段再搬到 outDir/static/*。
// - dev：将 /static/* 重写到 Vite 的 publicDir 根，使其命中 public/*。
// 这样 dev 与 prod 都以 /static/... 访问，与后端托管 dist-web/static/ 的路径契约一致。
function staticPassthroughPlugin(): Plugin {
  const publicDir = path.resolve(frontendDir, 'public')
  const outDir = path.resolve(repoRoot, 'dist-web')
  return {
    name: 'hrs-static-passthrough',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url?.startsWith('/static/')) {
          req.url = req.url.slice('/static'.length)
        }
        next()
      })
    },
    closeBundle() {
      const staticDir = path.join(outDir, 'static')
      mkdirSync(staticDir, { recursive: true })
      for (const name of readdirSync(publicDir)) {
        try {
          renameSync(path.join(outDir, name), path.join(staticDir, name))
        } catch {
          // public 内容未随构建出现在 outDir 根时忽略。
        }
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const developmentEnv = command === 'serve' ? loadEnv(mode, repoRoot, 'HRS_WEB_') : {}
  const systemDevProxy = command === 'serve' ? createSystemDevProxy(repoRoot, developmentEnv.HRS_WEB_SYSTEM_API_TARGET, developmentEnv.HRS_WEB_SYSTEM_DEV_AUTH) : undefined
  return {
  define: {
    __APP_PACKAGE_VERSION__: JSON.stringify(appVersion),
    __APP_REVISION__: JSON.stringify(appRevision),
    __APP_BUILD_TIME__: JSON.stringify(buildTime),
  },
  resolve: {
    // 路径别名：@ → src，@utils → src/utils，@components → src/components（桶写法由各自 index.ts 提供）。
    // 需与 tsconfig.app.json(compilerOptions.paths) 和 vitest.config.ts(resolve.alias) 同步，否则解析不一致。
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@utils': fileURLToPath(new URL('./src/utils', import.meta.url)),
      '@components': fileURLToPath(new URL('./src/components', import.meta.url)),
    },
  },
  plugins: [
    ...(systemDevProxy ? [systemDevProxy.plugin] : []),
    // 仅开发期：过滤沙箱/工具链基础设施错误，避免它们以整页 overlay 的形式盖住页面。
    createDevHmrErrorFilterPlugin(),
    staticPassthroughPlugin(),
    buildMetadataPlugin(),
    tailwindcss(),
    react({
      babel: {
        plugins: [['babel-plugin-react-compiler']],
      },
    }),
  ],
  server: {
    host: '0.0.0.0',  // 允许公网访问
    port: 1022,       // 默认端口
    proxy: {
      ...(systemDevProxy?.proxy ?? {}),
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    // 打包输出到项目根目录的 dist-web 文件夹
    // 内部布局：
    //   - dist-web/index.html + dist-web/assets/*：参与打包的前端产物
    //   - dist-web/static/*：从 apps/hrs-web/public 直通、不参与打包的第三方资源（universe 背景、stocks.index.json 等），由 staticPassthroughPlugin 搬运
    outDir: path.resolve(__dirname, '../../dist-web'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: getVendorChunkName,
      },
    },
  },
  }
})
