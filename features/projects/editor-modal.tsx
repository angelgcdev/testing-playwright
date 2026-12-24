"use client";

import type { ReactNode } from "react";
import { Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { JobDetail } from "@/features/dashboard/job-detail";
import { Fields } from "@/features/editor/editor";
import type { FileEdit } from "@/features/files/files";
import type { MediaPreviewItem } from "@/features/files/media-preview";
import {
  CredentialsPromptDialog,
  DeleteProjectDialog,
  type CredentialsPromptState,
} from "@/features/projects/project-dialogs";
import type { Row } from "@/shared/types/domain";

type EditorFormProps = {
  modal: string;
  value: Row;
  projectData: Row;
  projectId?: number;
  draft?: Row;
  busy: boolean;
  focusCred?: "email" | "password";
  onChange: (next: Row) => void;
  onSwitchKind: (kind: "cases" | "flows") => void;
  onShowFiles: (edit: FileEdit) => void;
  onDiscardDraft: (draftId: number) => void;
  onDismiss: () => void;
  onSubmit: () => void;
};

export function EditorForm({
  modal,
  value,
  projectData,
  projectId,
  draft,
  busy,
  focusCred,
  onChange,
  onSwitchKind,
  onShowFiles,
  onDiscardDraft,
  onDismiss,
  onSubmit,
}: EditorFormProps) {
  const confirm = useConfirm();
  return (
    <form
      className="grid min-w-0 grid-cols-1 gap-4 p-4 md:gap-6 md:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {value.draftId && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Check className="size-4 text-success" />
          Grabación terminada. Puedes corregir cualquier paso.
        </div>
      )}
      <Fields
        showFiles={onShowFiles}
        kind={modal}
        v={value}
        set={onChange}
        d={projectData}
        projectId={projectId}
        focusField={modal === "envs" ? focusCred : undefined}
      />
      {value.draftId && !draft?.result.resume && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            Opciones de grabación
          </summary>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onSwitchKind(modal === "cases" ? "flows" : "cases")}
            >
              {modal === "cases"
                ? "Guardar como flujo"
                : "Guardar como prueba"}
            </Button>
          </div>
        </details>
      )}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 bg-card py-4">
        {value.draftId && (
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              const confirmed = await confirm({
                title: "¿Descartar esta grabación y sus cambios?",
                description: "Los pasos grabados se perderán de forma permanente.",
                confirmLabel: "Descartar",
                variant: "destructive",
              });
              if (confirmed) onDiscardDraft(value.draftId);
            }}
          >
            <Trash2 />
            Descartar grabación
          </Button>
        )}
        <Button variant="outline" type="button" onClick={onDismiss}>
          {value.draftId ? "Salir del editor" : "Cancelar"}
        </Button>
        <Button disabled={busy}>
          <Check />
          {busy ? "Guardando…" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

type EditorModalProps = {
  modal: string;
  editing: boolean;
  value: Row;
  detail?: Row;
  projectData: Row;
  busy: boolean;
  credPrompt?: CredentialsPromptState;
  title: string;
  ariaLabel: string;
  alert: ReactNode;
  form: ReactNode;
  kindLabel: (kind: string) => string;
  onDismiss: () => void;
  onRunAnyway: () => void;
  onAddCredentials: () => void;
  onDeleteProject: () => void;
  onStopJob: (jobId: number) => void;
  onEdit: (kind: string, item?: Row) => void;
  onRun: (kind: string, item: Row) => void;
  onPreview: (item: MediaPreviewItem) => void;
};

export function EditorModal({
  modal,
  editing,
  value,
  detail,
  projectData,
  busy,
  credPrompt,
  title,
  ariaLabel,
  alert,
  form,
  kindLabel,
  onDismiss,
  onRunAnyway,
  onAddCredentials,
  onDeleteProject,
  onStopJob,
  onEdit,
  onRun,
  onPreview,
}: EditorModalProps) {
  const modalBody = (
    <>
      {!editing && alert}
      {modal === "credentialsPrompt" && credPrompt ? (
        <CredentialsPromptDialog
          prompt={credPrompt}
          onRunAnyway={onRunAnyway}
          onAddCredentials={onAddCredentials}
        />
      ) : modal === "deleteProject" ? (
        <DeleteProjectDialog
          name={value.name}
          busy={busy}
          onCancel={onDismiss}
          onConfirm={onDeleteProject}
        />
      ) : modal === "detail" && detail ? (
        <JobDetail
          detail={detail}
          data={projectData}
          kindLabel={kindLabel}
          onStop={onStopJob}
          onEdit={onEdit}
          onRun={onRun}
          onPreview={onPreview}
        />
      ) : (
        modal && modal !== "detail" && !editing && form
      )}
    </>
  );

  const dialogClass =
    modal === "detail"
      ? "max-h-[90dvh] w-[min(96vw,1120px)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-[1120px]"
      : modal === "settings"
        ? "max-h-[90dvh] w-[min(94vw,660px)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-[660px]"
        : "max-h-[90dvh] w-[min(94vw,500px)] max-w-none gap-0 overflow-y-auto p-0 sm:max-w-[500px]";

  return (
    <>
      <Sheet
        open={modal === "envs"}
        onOpenChange={(open) => {
          if (!open) onDismiss();
        }}
      >
        <SheetContent
          side="right"
          aria-label={ariaLabel}
          aria-describedby={undefined}
          className="w-full gap-0 overflow-y-auto p-0 sm:max-w-[480px]"
        >
          <SheetHeader className="sticky top-0 z-10 bg-card px-4 py-4 md:px-6">
            <SheetTitle>{title}</SheetTitle>
          </SheetHeader>
          {modal === "envs" && modalBody}
        </SheetContent>
      </Sheet>
      <Dialog
        open={!!modal && !editing && modal !== "envs"}
        onOpenChange={(open) => {
          if (!open) onDismiss();
        }}
      >
        <DialogContent
          aria-label={ariaLabel}
          aria-describedby={undefined}
          className={dialogClass}
        >
          <DialogHeader className="sticky top-0 z-10 bg-card px-4 py-4 md:px-6">
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          {modal && !editing && modal !== "envs" && modalBody}
        </DialogContent>
      </Dialog>
    </>
  );
}

type FullPageEditorProps = {
  backLabel: string;
  noun: string;
  envName: string;
  projectName: string;
  isDraft: boolean;
  busy: boolean;
  alert: ReactNode;
  form: ReactNode;
  onDismiss: () => void;
};

export function FullPageEditor({
  backLabel,
  noun,
  envName,
  projectName,
  isDraft,
  busy,
  alert,
  form,
  onDismiss,
}: FullPageEditorProps) {
  return (
    <main className="mx-auto max-w-[1010px] px-4 py-6 pb-44 md:px-8 md:py-8">
      <div className="mb-6 flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="pl-0 text-primary hover:bg-transparent hover:text-primary/80"
          disabled={busy}
          onClick={onDismiss}
        >
          ← {backLabel}
        </Button>
        <span>
          {envName} · {projectName}
        </span>
      </div>
      <h1 className="text-[28px] font-bold tracking-tight">
        {isDraft ? "Revisar " + noun : "Editar " + noun}
      </h1>
      {alert}
      {form}
    </main>
  );
}

export function getModalMeta(
  modal: string,
  value: Row,
  detail: Row | undefined,
  nav: Record<string, [string, unknown, string?, string?]>,
) {
  const title =
    modal === "deleteProject"
      ? "¿Eliminar proyecto?"
      : modal === "credentialsPrompt"
        ? "Credenciales recomendadas"
        : modal === "detail"
          ? detail?.name
          : modal === "settings"
            ? "Configuración del proyecto"
            : (value.id ? "Editar " : "Crear ") + nav[modal]?.[2];
  const ariaLabel =
    modal === "settings"
      ? "Configuración del proyecto"
      : modal === "deleteProject"
        ? "Eliminar proyecto"
        : modal === "credentialsPrompt"
          ? "Credenciales recomendadas"
          : "Editor";
  return { title, ariaLabel };
}
