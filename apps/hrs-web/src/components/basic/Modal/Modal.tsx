/**
 * 模态框组件（Modal）
 *
 * 基于 HeroUI Modal 二次封装，支持两种模式：
 *
 * 【声明式（推荐）】isOpen / onClose 控制显隐，children 用 Header / Body / Footer 组织
 * 【复合组件】Root / Backdrop / Container / Dialog 自由组合，支持全部配置
 *
 * @example
 * ```tsx
 * // 声明式（推荐）
 * <Modal isOpen={open} onClose={() => setOpen(false)} size="md">
 *   <Modal.Header>
 *     <Modal.Heading>编辑持仓</Modal.Heading>
 *   </Modal.Header>
 *   <Modal.Freedom>
 *     <div className="absolute top-4 right-4">右上角自由元素</div>
 *   </Modal.Freedom>
 *   <Modal.Body>
 *     <input ... />
 *   </Modal.Body>
 *   <Modal.Footer>
 *     <Button variant="secondary" onClick={() => setOpen(false)}>取消</Button>
 *     <Button onClick={handleSave}>保存</Button>
 *   </Modal.Footer>
 * </Modal>
 *
 * // 复合组件（完全自定义）
 * <Modal.Root>
 *   <Modal.Backdrop variant="blur">
 *     <Modal.Container size="lg">
 *       <Modal.Dialog>
 *         <Modal.Header><Modal.Heading>标题</Modal.Heading></Modal.Header>
 *         <Modal.Body>内容</Modal.Body>
 *         <Modal.Footer>
 *           <Button slot="close">确认</Button>
 *         </Modal.Footer>
 *       </Modal.Dialog>
 *     </Modal.Container>
 *   </Modal.Backdrop>
 * </Modal.Root>
 * ```
 *
 * @author Lensgcx (GaoCangxiong)
 */
import { Children, isValidElement, type ReactNode } from 'react';
import { Modal as HeroUIModal } from '@heroui/react';
import { ModalOverlay } from 'react-aria-components/Modal';
import { cn } from '../../../utils/cn';
import { Separator } from '../Separator';
import { ScrollShadow } from '../ScrollShadow';

/** 尺寸 → Dialog 圆角映射 */
const SIZE_RADIUS_MAP: Record<string, string> = {
  xs: 'rounded-lg',
  sm: 'rounded-lg',
  md: 'rounded-xl',
  lg: 'rounded-xl',
  full: 'rounded-none',
  cover: 'rounded-xl',
};

/** 遮罩变体 → 渐变样式映射 */
const VARIANT_GRADIENT_MAP: Record<string, string> = {
  opaque: 'bg-linear-to-t from-black/20 via-black/10 to-transparent dark:from-zinc-800/20 dark:via-zinc-800/15',
  blur: 'bg-linear-to-t from-black/50 via-black/25 to-transparent dark:from-zinc-800/40 dark:via-zinc-800/20',
  transparent: 'bg-transparent',
};


/** 声明式 Modal 属性 */
interface HrsModalProps {
  /** 子组件内容（Header / Body / Footer / Freedom） */
  children: React.ReactNode;
  /** 是否显示 */
  isOpen?: boolean;
  /** 尺寸，默认 'md' */
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'full' | 'cover';
  /** 位置，默认 'center' */
  placement?: 'auto' | 'top' | 'center' | 'bottom';
  /** 滚动行为，默认 'inside' */
  scroll?: 'inside' | 'outside';
  /** 遮罩变体，默认 'opaque' */
  variant?: 'opaque' | 'blur' | 'transparent';
  /** 点击遮罩可关闭，默认 true */
  isDismissable?: boolean;
  /** 隐藏关闭按钮，默认 false */
  hideCloseButton?: boolean;
  /** Dialog 自定义 className */
  dialogClassName?: string;
  /** Backdrop 自定义 className */
  backdropClassName?: string;
  /** Header 自定义 className */
  headerClassName?: string;
  /** Body 自定义 className */
  bodyClassName?: string;
  /** Footer 自定义 className */
  footerClassName?: string;
  /** 关闭回调 */
  onClose?: () => void;
}

/** Freedom 自由插槽：允许在 backdrop 子层中注入任意 DOM */
interface HrsModalFreedomProps {
  children?: ReactNode;
}

const HrsModalFreedom: React.FC<HrsModalFreedomProps> = ({ children }) => <>{children}</>;


/** 声明式 Modal（内部实现） */
const HrsModal: React.FC<HrsModalProps> = ({
  children,
  isOpen,
  onClose,
  size = 'md',
  placement = 'center',
  scroll = 'inside',
  variant = 'blur',
  isDismissable = true,
  hideCloseButton = false,
  dialogClassName,
  backdropClassName,
  headerClassName,
  bodyClassName,
  footerClassName,
}) => {
  // ---- 提取 Header / Body / Footer ----
  const bodyParts: ReactNode[] = [];
  const headerParts: ReactNode[] = [];
  const footerParts: ReactNode[] = [];
  const freedomParts: ReactNode[] = [];

  Children.forEach(children, (child: ReactNode) => {
    if (isValidElement(child) && child.type === HrsModalFreedom) {
      freedomParts.push((child.props as { children?: ReactNode }).children);
    } else if (isValidElement(child) && child.type === HeroUIModal.Footer) {
      footerParts.push((child.props as { children?: ReactNode }).children);
    } else if (isValidElement(child) && child.type === HeroUIModal.Header) {
      headerParts.push((child.props as { children?: ReactNode }).children);
    } else if (isValidElement(child) && child.type === HeroUIModal.Body) {
      bodyParts.push((child.props as { children?: ReactNode }).children);
    }
  });

  const resolvedFooter = footerParts.length > 0 ? footerParts : null;
  const resolvedFreedom = freedomParts.length > 0 ? freedomParts : null;

  return (
    <HeroUIModal.Root isOpen={isOpen} onOpenChange={(open) => { if (!open) onClose?.(); }}>
      {/* 不用 HeroUIModal.Backdrop：它内部把 children 用 ModalContext.Provider 包裹后传给 rac 的
          ModalOverlay，而 ModalOverlay 内的 Pressable 要求子节点是单一 DOM 元素，Provider 非 DOM 会触发
          "PressResponder was rendered without a pressable child"。这里直接用 rac ModalOverlay，
          子节点直接是单一 DOM 包装层，里面再放 Container 和 Freedom，规避该警告。 */}
      <ModalOverlay
        isDismissable={isDismissable}
        className={cn('modal__backdrop hrs-modal-backdrop', VARIANT_GRADIENT_MAP[variant], variant === 'blur' && 'backdrop-blur', backdropClassName)}
      >
        <HeroUIModal.Container className="w-full relative" size={size} placement={placement} scroll={scroll}>
          {/* Dialog 自身不留内边距，由 Header / Body / Footer 各自持有，滚动容器才能贴齐弹窗右边缘。 */}
          <HeroUIModal.Dialog
            className={cn('hrs-modal-dialog !p-0', SIZE_RADIUS_MAP[size] ?? 'rounded-lg', dialogClassName)}
          >
            {/* Header + 关闭按钮 */}
            {(headerParts.length > 0 || !hideCloseButton) && (
              <HeroUIModal.Header className={cn('hrs-modal-header gap-2 px-6 pt-6', headerClassName)}>
                {headerParts}
                {!hideCloseButton && <HeroUIModal.CloseTrigger />}
              </HeroUIModal.Header>
            )}

            {/* Header 与 Body 之间的分割线：default 变体 + 两端渐隐 */}
            <Separator className="mx-6 my-3" gradient />

            {/* Body 仍是滚动容器；inside 模式下改由内层 ScrollShadow 滚动，以便滚动条贴边并带上下渐隐。
                outside 模式的 27px = 内容 24px + HeroUI 自带 3px 补偿，用于与 Header/Footer 对齐。 */}
            <HeroUIModal.Body
              className={cn(
                'hrs-modal-body',
                scroll === 'inside' ? 'flex flex-col !overflow-hidden' : '!pl-[27px] !pr-[27px]',
                bodyClassName,
              )}
            >
              {scroll === 'inside'
                ? <ScrollShadow className="min-h-0 flex-1 overscroll-contain px-6">{bodyParts}</ScrollShadow>
                : bodyParts}
            </HeroUIModal.Body>

            {/* Footer（可选） */}
            {resolvedFooter && (
              <HeroUIModal.Footer className={cn('hrs-modal-footer px-6 pb-6', footerClassName)}>
                {resolvedFooter}
              </HeroUIModal.Footer>
            )}
          </HeroUIModal.Dialog>
            {/* Freedom 自由插槽：必须渲染在 Dialog 之后，确保 DOM 顺序在后、层级高于对话框，
           其中的绝对定位元素（如右上角主题/语言切换）才能正常点击；其 absolute 定位仍相对 backdrop（fixed 创建定位上下文） */}
        {resolvedFreedom}
        </HeroUIModal.Container>

      </ModalOverlay>
    </HeroUIModal.Root>
  );
};

/** Modal 对外导出（Object.assign 合并声明式 + 复合组件） */
export const Modal = Object.assign(HrsModal, {
  Freedom: HrsModalFreedom,
  Root: HeroUIModal.Root,
  Trigger: HeroUIModal.Trigger,
  Backdrop: HeroUIModal.Backdrop,
  Container: HeroUIModal.Container,
  Dialog: HeroUIModal.Dialog,
  Header: HeroUIModal.Header,
  Heading: HeroUIModal.Heading,
  Icon: HeroUIModal.Icon,
  Body: HeroUIModal.Body,
  Footer: HeroUIModal.Footer,
  CloseTrigger: HeroUIModal.CloseTrigger,
});
