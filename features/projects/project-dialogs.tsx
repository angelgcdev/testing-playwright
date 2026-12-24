import { KeyRound, Trash2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { Row } from "@/shared/types/domain";

export type CredentialsPromptState = {
  target: Row;
  missing: string[];
  proceed: () => void;
};

export function CredentialsPromptDialog({
  prompt,
  onRunAnyway,
  onAddCredentials,
}: {
  prompt: CredentialsPromptState;
  onRunAnyway: () => void;
  onAddCredentials: () => void;
}) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 p-4 md:gap-6 md:p-6">
      <Alert>
        <KeyRound />
        <AlertTitle>Flujo de autenticación detectado</AlertTitle>
        <AlertDescription>
          <p>
            El entorno <strong>{prompt.target.name}</strong> no tiene
            configurado: <strong>{prompt.missing.join(" ni ")}</strong>. Puedes
            añadir tus credenciales ahora o ejecutar la prueba tal como está.
          </p>
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="outline" onClick={onRunAnyway}>
          Ejecutar de todos modos
        </Button>
        <Button onClick={onAddCredentials}>
          <KeyRound />
          Añadir credenciales
        </Button>
      </div>
    </div>
  );
}

export function DeleteProjectDialog({
  name,
  busy,
  onCancel,
  onConfirm,
}: {
  name: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 p-4 md:gap-6 md:p-6">
      <p className="text-sm text-muted-foreground">
        Se eliminarán{" "}
        <strong className="break-words text-foreground">{name}</strong> y todos
        sus entornos, credenciales, pruebas, flujos, archivos e historial de
        ejecuciones.
      </p>
      <strong className="text-sm">Esta acción no se puede deshacer.</strong>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button variant="outline" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button variant="destructive" disabled={busy} onClick={onConfirm}>
          <Trash2 />
          {busy ? "Eliminando…" : "Eliminar proyecto"}
        </Button>
      </div>
    </div>
  );
}
