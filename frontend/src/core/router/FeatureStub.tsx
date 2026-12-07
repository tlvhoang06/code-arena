import { ArenaPreview } from './ArenaPreview';

export interface AppFeatureStubProps {
  title: string;
  description: string;
  owner: string;
  taskId: string;
  apiContractRef: string;
  sectionTitle?: string;
}

/**
 * Compatibility adapter delegating AppShell feature stubs to the unified ArenaPreview shell.
 */
export function AppFeatureStub({
  title,
  description,
  sectionTitle,
}: AppFeatureStubProps) {
  return (
    <ArenaPreview
      variant="page"
      title={title}
      description={description}
      sectionTitle={sectionTitle}
      wireframe="console"
      highlights={[
        'Giao diện thao tác đang được hoàn thiện theo kiến trúc CodeArena.',
        'Dữ liệu và kiểm duyệt tuân thủ đồng bộ phân quyền RBAC.',
        'Quay về Practice Dojo hoặc Dashboard để tiếp tục luyện tập ngay.',
      ]}
    />
  );
}

export interface WorkspaceFeatureStubProps {
  modeLabel: string;
  title: string;
  backTo: string;
  backLabel: string;
  owner: string;
  taskId: string;
  apiContractRef: string;
  centerLabel: string;
}

/**
 * Compatibility adapter delegating WorkspaceShell stubs to the unified ArenaPreview workspace.
 */
export function WorkspaceFeatureStub({
  modeLabel,
  title,
  backTo,
  backLabel,
  centerLabel,
}: WorkspaceFeatureStubProps) {
  return (
    <ArenaPreview
      variant="workspace"
      modeLabel={modeLabel}
      title={title}
      description="Không gian thi đấu Split-Screen đang được hoàn thiện đồng bộ với hệ thống chấm go-judge."
      backTo={backTo}
      backLabel={backLabel}
      centerLabel={centerLabel}
      wireframe="match"
      highlights={[
        'Split-Screen 2 khung đề bài và trình soạn thảo Monaco.',
        'Đồng hồ đếm ngược thời gian thực & trạng thái đối thủ.',
        'Nộp bài trực tiếp qua go-judge sandbox và cập nhật ELO.',
      ]}
    />
  );
}
