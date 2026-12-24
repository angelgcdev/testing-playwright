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
    <div className="form">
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
      <div className="actions end">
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
    <div className="form">
      <p>
        Se eliminarán <strong className="projectName">{name}</strong> y todos
        sus entornos, credenciales, pruebas, flujos, archivos e historial de
        ejecuciones.
      </p>
      <strong>Esta acción no se puede deshacer.</strong>
      <div className="actions end">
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
