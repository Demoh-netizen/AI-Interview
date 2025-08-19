import { useState, useEffect } from "react";

export type PermissionStatusMap = {
  microphone?: PermissionState;
  camera?: PermissionState;
  display?: "granted" | "denied" | "prompt" | null;
};

export function usePermissions() {
  const [status, setStatus] = useState<PermissionStatusMap>({
    microphone: "prompt",
    camera: "prompt",
    display: null, // Screen capture API does not use navigator.permissions
  });

  useEffect(() => {
    const checkPermissions = async () => {
      try {
        const micPerm = await navigator.permissions.query({ name: "microphone" as PermissionName });
        const camPerm = await navigator.permissions.query({ name: "camera" as PermissionName });

        micPerm.onchange = () => setStatus((prev) => ({ ...prev, microphone: micPerm.state }));
        camPerm.onchange = () => setStatus((prev) => ({ ...prev, camera: camPerm.state }));

        setStatus({
          microphone: micPerm.state,
          camera: camPerm.state,
          display: null, // cannot be pre-checked, only detected on error
        });
      } catch (err) {
        // Permissions API may fail in some browsers
        console.warn("Permission API error:", err);
      }
    };

    checkPermissions();
  }, []);

  return status;
}
