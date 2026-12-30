"use client";

import { useRef, useState } from "react";
import { useHistory } from "./history";

export function useUpload() {
  const ref = useRef<HTMLDialogElement>(null);
  return { ref, open: () => ref.current?.showModal() };
}

export function UploadDialog({ dialog }: { dialog: React.RefObject<HTMLDialogElement | null> }) {
  const { loadFiles, forget, data } = useHistory();
  const [keep, setKeep] = useState(false);
  const [state, setState] = useState<{ reading?: boolean; error?: string }>({});
  const [over, setOver] = useState(false);

  const take = async (list: FileList | null) => {
    if (!list?.length) return;
    setState({ reading: true });
    const error = await loadFiles([...list], keep);
    setState(error ? { error } : {});
    if (!error) dialog.current?.close();
  };

  return (
    <dialog ref={dialog} className="upload" aria-labelledby="upload-title" onClick={(e) => e.target === dialog.current && dialog.current?.close()}>
      <div className="upload-body">
        <h2 id="upload-title">Add your listening history</h2>
        <p>The file is read inside this browser tab. It is never sent anywhere; this site has no server to send it to.</p>
        <label
          className={over ? "drop over" : "drop"}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void take(e.dataTransfer.files);
          }}
        >
          <input
            type="file"
            accept=".zip,.json,application/zip,application/json"
            multiple
            onChange={(e) => {
              void take(e.target.files);
              e.target.value = "";
            }}
          />
          <strong>{state.reading ? "Reading your history…" : "Choose the zip or JSON files"}</strong>
          <span>or drop them here</span>
        </label>
        {state.error && (
          <p className="error" role="alert">
            {state.error}
          </p>
        )}
        <label className="keep">
          <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
          Remember it in this browser, so it is here next time
        </label>
        <h3>Getting the file from Spotify</h3>
        <ol>
          <li>Sign in at spotify.com and open Account, then Account privacy.</li>
          <li>Under Download your data, tick Extended streaming history and request it.</li>
          <li>Confirm the email, then wait for the download link. It can take weeks.</li>
        </ol>
        <p className="quiet">In a hurry? The Account data package arrives sooner and also works, with only the last year in it.</p>
        <div className="row">
          <button type="button" className="btn" onClick={() => dialog.current?.close()}>
            Close
          </button>
          {data?.source === "file" && (
            <button
              type="button"
              className="link"
              onClick={() => {
                forget();
                dialog.current?.close();
              }}
            >
              Forget my file and show the sample
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
