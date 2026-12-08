/**
 * WatchlistGroupPanel —— 自选股分类面板（页面左侧）。
 *
 * 结构：
 * - 顶部：标题「分组」+ 新增分类按钮（点击弹出表单弹框）
 * - 列表：一层平铺的分类，使用 ListCard 展示（标题=分类名称、描述=分类描述、右侧 Chip=个股数量）
 * - 每条卡片右上角有「编辑 / 删除」操作（包裹层），编辑复用新增弹框
 *
 * 纯展示 + 交互回调，状态由父级（WatchlistPage / useWatchlistManager）托管。
 *
 * @author Lensgcx (GaoCangxiong)
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import AnimCard from '@components/common/Card/AnimCard/AnimCard';
import { ScrollShadow } from '@components/basic/ScrollShadow';
import { ListCard } from '@components/common/Card';
import { HrsButton, HrsInput, HrsTextArea } from '@components';
import { Description, TextField } from '@heroui/react';


import { Modal } from '@components/basic/Modal';
import { ConfirmDialog } from '@components/common/ConfirmDialog';
import type { WatchlistGroup } from '@/api/watchlist/watchlist';

export interface WatchlistGroupPanelProps {
  groups: WatchlistGroup[];
  loading?: boolean;
  activeGroupId: number | null;
  onSelect: (id: number) => void;
  /** 新增分类（分类名称必填、分类描述选填） */
  onCreate: (name: string, description?: string) => Promise<void> | void;
  /** 编辑分类（分类名称必填、分类描述选填），按 groupCode 定位 */
  onRename: (groupCode: string, payload: { name?: string; description?: string }) => Promise<void> | void;
  /** 删除分类（逻辑删除），按 groupCode 定位 */
  onDelete: (groupCode: string) => Promise<void> | void;
}

export default function WatchlistGroupPanel({
  groups,
  loading,
  activeGroupId,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: WatchlistGroupPanelProps) {
  // 弹框状态：editingGroup 为 null 表示新增，非 null 表示编辑（带初始值）
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<WatchlistGroup | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [isGroupSubmitting, setGroupSubmitting] = useState(false);
  const groupSubmissionRef = useRef(false);

  // 删除确认
  const [pendingDelete, setPendingDelete] = useState<WatchlistGroup | null>(null);

  const openCreate = () => {
    setEditingGroup(null);
    setFormName('');
    setFormDescription('');
    setModalOpen(true);
  };

  const openEdit = useCallback((group: WatchlistGroup) => {
    setEditingGroup(group);
    setFormName(group.name);
    setFormDescription(group.description || '');
    setModalOpen(true);
  }, []);

  const groupCards = useMemo(() => groups.map((group) => (
    <ListCard
      key={group.id}
      title={group.name}
      description={group.description || '—'}
      count={group.itemCount}
      isActive={group.id === activeGroupId}
      skipEntrance
      onClick={() => onSelect(group.id)}
      onEdit={() => openEdit(group)}
      onDelete={() => setPendingDelete(group)}
    />
  )), [groups, activeGroupId, onSelect, openEdit]);

  const closeModal = () => {
    setModalOpen(false);
    setEditingGroup(null);
    setFormName('');
    setFormDescription('');
  };

  const submitGroup = async () => {
    const name = formName.trim();
    if (!name || groupSubmissionRef.current) return;
    const description = formDescription.trim();
    groupSubmissionRef.current = true;
    setGroupSubmitting(true);
    try {
      if (editingGroup) {
        await onRename(editingGroup.groupCode, { name, description });
      } else {
        await onCreate(name, description);
      }
      closeModal();
    } finally {
      groupSubmissionRef.current = false;
      setGroupSubmitting(false);
    }
  };

  const isNameValid = formName.trim().length > 0;

  return (
    <AnimCard className="flex flex-col py-4 h-full">
      <div className="flex items-center justify-between mb-4 px-4">
        <div className="flex items-center gap-2">
          <span className="text-foreground-dim text-md font-semibold">分组</span>
          <span className="text-xs text-foreground-soft">({groups.length})</span>
        </div>
        <HrsButton variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 m-0" />
          新增
        </HrsButton>
      </div>

      <ScrollShadow className="min-h-0 flex-1" aria-busy={loading}>
        <div className="space-y-1.5 px-4">
          {groupCards.length > 0 ? groupCards : (
            <p role="status" className="py-6 text-center text-sm text-foreground-soft">
              {loading ? '加载中…' : '暂无分组，请先新增'}
            </p>
          )}
        </div>
      </ScrollShadow>

      {/* 新增 / 编辑分类弹框 */}
      <Modal isOpen={modalOpen} onClose={() => { if (!groupSubmissionRef.current) closeModal(); }} size="md">
        <Modal.Header>
          <Modal.Heading>{editingGroup ? '编辑分类' : '新增分类'}</Modal.Heading>
        </Modal.Header>
        <Modal.Body>
          <div className="space-y-4">
            <TextField className="w-full" >
              <label className="text-sm font-medium text-text">
                分类名称<span className="text-danger ml-0.5">*</span>
              </label>
              <HrsInput
                className="w-full"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="请输入分类名称"
                maxLength={50}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) void submitGroup();
                }}
                autoFocus
              />
              {!isNameValid && (
                <p className="text-xs text-danger">分类名称不能为空</p>
              )}
            </TextField>
            <TextField className="w-full">
              <label className="text-sm font-medium text-text">分类描述</label>
              <HrsTextArea
                className="w-full"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="请输入分类描述（选填）"
                aria-describedby="textarea-controlled-description"
                rows={3}
                maxLength={20}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) void submitGroup();
                }}
              />
              <Description id="textarea-controlled-description">
                {formDescription.length} / 20
              </Description>
            </TextField>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <HrsButton variant="secondary" isDisabled={isGroupSubmitting} onClick={closeModal}>
            取消
          </HrsButton>
          <HrsButton variant="primary" isLoading={isGroupSubmitting} isDisabled={!isNameValid || isGroupSubmitting} onClick={submitGroup}>
            {editingGroup ? '保存' : '创建'}
          </HrsButton>
        </Modal.Footer>
      </Modal>

      <ConfirmDialog
        isOpen={pendingDelete != null}
        title="删除分组"
        message={`确定删除分组「${pendingDelete?.name ?? ''}」吗？该分组下的自选股将一并删除。`}
        confirmText="删除"
        cancelText="取消"
        isDanger
        onConfirm={async () => {
          if (pendingDelete) await onDelete(pendingDelete.groupCode);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </AnimCard>
  );
}
