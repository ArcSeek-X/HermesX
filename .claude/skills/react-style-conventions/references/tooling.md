# 工具链配置与 CI 卡点

配置按「先 warn 后 error、老文件豁免」顺序落地，避免一次性改动把团队 CI 打爆。

## 目录

1. 依赖安装
2. stylelint
3. ESLint
4. Prettier
5. package.json 脚本与 lint-staged
6. 渐进式启用策略

---

## 1. 依赖安装

```bash
# 基础
pnpm add -D stylelint stylelint-config-standard stylelint-config-recess-order postcss-html
# SCSS 项目额外
pnpm add -D stylelint-config-standard-scss postcss-scss
# ESLint 侧
pnpm add -D eslint-plugin-tailwindcss prettier prettier-plugin-tailwindcss
# 运行时（组件侧）
pnpm add clsx tailwind-merge class-variance-authority
```

> `stylelint-config-recess-order` 用属性顺序约定，与 `prettier-plugin-tailwindcss` 的类序互补，二者不冲突（一个管 CSS 属性、一个管 className 内工具类顺序）。

---

## 2. stylelint

`.stylelintrc.json` 混合项目示例。全局文件默认使用 kebab-case 或 BEM。先对所有 SCSS 加载 Sass 规则和解析器，再覆盖模块类名。`.module.scss` 同时匹配两项，顺序需保留。

```json
{
  "extends": ["stylelint-config-standard"],
  "ignoreFiles": ["dist/**", "node_modules/**", "src/**/legacy/**"],
  "rules": {
    "selector-class-pattern": [
      "^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$",
      {
        "message": "类名必须 kebab-case 或 BEM（block__element--modifier）",
        "resolveNestedSelectors": true
      }
    ],
    "selector-max-id": 0,
    "selector-max-type": [1, { "ignore": ["descendant", "compounded"] }],
    "selector-max-compound-selectors": 2,
    "selector-max-specificity": "0,2,0",
    "declaration-no-important": true,
    "max-nesting-depth": 3,
    "custom-property-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*$",
    "no-descending-specificity": null,
    "at-rule-no-unknown": [true, { "ignoreAtRules": ["tailwind", "apply", "layer", "screen", "config", "theme", "utility", "variant", "custom-variant"] }],
    "function-no-unknown": [true, { "ignoreFunctions": ["theme", "screen"] }]
  },
  "overrides": [
    {
      "files": ["**/*.scss"],
      "extends": ["stylelint-config-standard-scss"],
      "customSyntax": "postcss-scss"
    },
    {
      "files": ["**/*.module.css", "**/*.module.scss"],
      "rules": {
        "selector-class-pattern": ["^[a-z][a-zA-Z0-9]*$", { "resolveNestedSelectors": true }],
        "selector-pseudo-class-no-unknown": [true, { "ignorePseudoClasses": ["global", "local"] }]
      }
    }
  ]
}
```

**唯一关键节点的 ID 例外**：保留默认的 `selector-max-id` 和 `selector-max-specificity` 检查。对符合[关键节点约定](rules.md#4-嵌套与层级上限)的单独 ID 选择器，用一行注释注明职责并仅放行下一行。每个例外单独写一条，避免把子元素选择器一起放行。

```css
/* stylelint-disable-next-line selector-max-id, selector-max-specificity -- 应用唯一挂载节点 */
#root {
  min-height: 100vh;
}
```

用同一份配置执行 `pnpm exec stylelint "src/**/*.{css,scss}"`。建议在接入时逐项验证下表，反例应触发 `selector-class-pattern`。

| 文件 | 应通过 | 应报错 |
|---|---|---|
| `form.scss`、`global.css` | `.form-field`、`.user-card__title--compact`、`.form-field.has-error` | `.avatarFrame` |
| `user-card.module.scss`、`panel.module.css` | `.root`、`.avatarFrame`、`.root.hasError` | `.avatar-frame`、`.has-error` |

正则只校验拼写。评审时还要检查状态类是否限定宿主、属性和实际行为是否一致。

过渡期可用 `lint-staged` 校验暂存的 CSS 和 SCSS，完整扫描保留给 CI。

---

## 3. ESLint

`.eslintrc.cjs`（v8 风格；v9 flat config 结构等价，见注释）：

```js
module.exports = {
  extends: ['plugin:tailwindcss/recommended'],
  plugins: ['tailwindcss'],
  settings: {
    tailwindcss: { config: 'tailwind.config.js', callees: ['cn', 'cva', 'clsx'] },
  },
  rules: {
    'tailwindcss/classnames-order': 'warn',
    'tailwindcss/no-contradicting-classname': 'error',
    'tailwindcss/no-custom-classname': ['warn', { whitelist: ['is-[a-z-]*', 'has-[a-z-]*'] }],
    // 禁止用样式类做 JS 选择器
    'no-restricted-syntax': [
      'error',
      {
        selector:
          "CallExpression[callee.property.name=/^(querySelector|querySelectorAll|closest)$/] > Literal[value=/^\\./]",
        message: '不要用 class 选择器做 JS 查询，改用 data-testid / data-state',
      },
      {
        selector: "JSXAttribute[name.name='className'] > JSXExpressionContainer > BinaryExpression",
        message: '禁止用字符串拼接 className，请使用 cn()',
      },
    ],
  },
}
```

> flat config（v9）把 `module.exports` 换成 `export default [...]`，`settings`/`rules` 放进同名对象即可。

补充规则（可选，团队强制力更强时开启）：
- `react/jsx-no-target-blank`、`jsx-a11y/*` 与样式无关，不属本规范范围
- 禁止内联 style：`react/forbid-dom-props: ["warn", { forbid: ["style"] }]`，仅放开动态计算的动画进度等场景（用注释豁免）

---

## 4. Prettier

`.prettierrc`：

```json
{
  "semi": false,
  "singleQuote": true,
  "printWidth": 100,
  "plugins": ["prettier-plugin-tailwindcss"],
  "tailwindStylesheet": "./src/style/index.css",
  "tailwindFunctions": ["cn", "cva", "clsx"]
}
```

Tailwind v4 使用支持 `tailwindStylesheet` 的插件版本，路径相对于 Prettier 配置文件。两种主题方案都指向应用实际加载的 CSS 入口，根配置由入口的 `@config` 引入。

`tailwindFunctions` 很关键：让插件能识别 `cn()` / `cva()` 内的类并按标准顺序排序，否则这些位置不排序。

---

## 5. package.json 脚本与 lint-staged

```json
{
  "scripts": {
    "lint:style": "stylelint \"src/**/*.{css,scss}\" --allow-empty-input",
    "lint:style:fix": "stylelint \"src/**/*.{css,scss}\" --fix",
    "lint:js": "eslint src --ext .ts,.tsx",
    "lint": "pnpm lint:js && pnpm lint:style",
    "format": "prettier --write \"src/**/*.{ts,tsx,css,scss}\""
  },
  "lint-staged": {
    "*.{ts,tsx}": ["eslint --fix", "prettier --write"],
    "*.{css,scss}": ["stylelint --fix", "prettier --write"]
  }
}
```

CI 里冻结：`pnpm lint` 必须为 0 error、`git diff --exit-code` 检查 `--fix` 后无残留（说明本地未格式化）。

---

## 6. 渐进式启用策略

1. **第 1 周**：全部规则设 `warn`，老目录加 `ignoreFiles`。
2. **第 2–3 周**：新增文件不得出现 warn（CI 只对新增文件跑 error 级别）。
3. **第 4 周**：`declaration-no-important`、`selector-class-pattern`、`selector-max-id` 提为 error。
4. **第 6 周起**：每个迭代把 1–2 个老模块移出 `ignoreFiles`，跑 `--fix` 后人工确认视觉回归。
5. **长期**：`selector-class-pattern` 永不放宽；新增豁免必须写进 `ignoreFiles` 并附 issue 链接。
