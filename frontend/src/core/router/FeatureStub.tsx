import { Link } from 'react-router-dom';
import { ArrowLeft, Moon, Sun } from 'lucide-react';
import { useTheme } from '@/core/theme/ThemeProvider';
import { PageHeader, ResizableSplitLayout, WorkspaceShell } from '@/shared/layouts';
import {
  Badge,
  Button,
  EmptyState,
  LoadingState,
  MascotSlot,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/ui';

export interface AppFeatureStubProps {
  title: string;
  description: string;
  owner: string;
  taskId: string;
  apiContractRef: string;
  sectionTitle?: string;
}

/**
 * Clean placeholder page for AppShell-hosted feature modules prior to feature sprint wiring.
 */
export function AppFeatureStub({
  title,
  description,
  owner,
  taskId,
  apiContractRef,
  sectionTitle,
}: AppFeatureStubProps) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        description={description}
        breadcrumbs={[
          { label: 'Arena', to: '/' },
          { label: sectionTitle ?? title },
        ]}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/">
              <ArrowLeft aria-hidden="true" />
              Về Arena
            </Link>
          </Button>
        }
      />

      <EmptyState
        mascot={<MascotSlot mood="idle" size="md" />}
        title={`Phân hệ ${sectionTitle ?? title} sẵn sàng triển khai`}
        description={`Phụ trách: ${owner} · ${taskId} · Tham chiếu: ${apiContractRef}. Phạm vi MVP không bao gồm Spectator hoặc Run Sample ngoài contract.`}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge tone="brand" mono>
              {taskId}
            </Badge>
            <Badge tone="info" mono>
              {apiContractRef}
            </Badge>
          </div>
        }
      />
    </div>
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
 * Single-header full-viewport workspace stub using WorkspaceShell and ResizableSplitLayout.
 */
export function WorkspaceFeatureStub({
  modeLabel,
  title,
  backTo,
  backLabel,
  owner,
  taskId,
  apiContractRef,
  centerLabel,
}: WorkspaceFeatureStubProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <WorkspaceShell
      leftSlot={
        <>
          <Button asChild variant="ghost" size="sm">
            <Link to={backTo}>
              <ArrowLeft aria-hidden="true" />
              {backLabel}
            </Link>
          </Button>
          <Badge tone="brand" mono>
            {modeLabel}
          </Badge>
          <span className="truncate text-sm font-semibold text-ink-primary">{title}</span>
        </>
      }
      centerSlot={
        <Badge tone="neutral" mono>
          {centerLabel}
        </Badge>
      }
      rightSlot={
        <>
          <Badge tone="info" mono className="hidden sm:inline-flex">
            {taskId}
          </Badge>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? (
              <Sun className="size-4" aria-hidden="true" />
            ) : (
              <Moon className="size-4" aria-hidden="true" />
            )}
          </Button>
        </>
      }
    >
      <ResizableSplitLayout
        orientation="horizontal"
        defaultPrimarySize={45}
        minPrimarySize={25}
        primary={
          <div className="flex h-full flex-col gap-4 p-4">
            <EmptyState
              mascot={<MascotSlot mood="waiting" size="md" />}
              title={title}
              description={`Phụ trách: ${owner} · ${taskId} · ${apiContractRef}. Chỉ giữ nút Submit chính thức theo contract (không có Spectator / Run Sample).`}
              action={
                <Badge tone="brand" mono>
                  {apiContractRef}
                </Badge>
              }
            />
          </div>
        }
        secondary={
          <div className="flex h-full flex-col gap-4 p-4">
            <Tabs defaultValue="editor" className="flex h-full flex-col">
              <TabsList className="w-fit">
                <TabsTrigger value="editor">Code Editor</TabsTrigger>
                <TabsTrigger value="verdict">Verdict History</TabsTrigger>
              </TabsList>
              <TabsContent value="editor" className="flex-1 rounded-lg border border-border-subtle bg-surface p-4">
                <LoadingState variant="skeleton" rows={5} label="Monaco Editor workspace slot" />
              </TabsContent>
              <TabsContent value="verdict" className="flex-1 rounded-lg border border-border-subtle bg-surface p-4">
                <p className="text-sm text-ink-muted">
                  Kết quả chấm bài từ go-judge sẽ hiển thị tại đây khi nộp bài.
                </p>
              </TabsContent>
            </Tabs>
          </div>
        }
      />
    </WorkspaceShell>
  );
}
