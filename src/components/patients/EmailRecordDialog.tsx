"use client";

import { useState } from "react";
import { Mail, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n";

/** Demo email send: shows exactly what the patient would receive. Real delivery needs an email sending domain. */
export function EmailRecordDialog({ to, name, count, onSent }: { to: string; name: string; count: number; onSent: (msg: string) => void }) {
  const { t } = useT(); const [open, setOpen] = useState(false);
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button variant="outline"><Mail />{t("email.send")}</Button></DialogTrigger>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>{t("email.title")}</DialogTitle><DialogDescription>{t("demo.badge")}</DialogDescription></DialogHeader>
      <div className="space-y-3 text-sm">
        <p className="break-all"><span className="text-muted-foreground">{t("email.to")}: </span>{to}</p>
        <p className="font-medium">{t("email.subject")}</p>
        <p className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3">{t("email.body", { name, count })}</p>
        <p className="text-xs text-muted-foreground">{t("email.attach")}:</p>
        <ul className="space-y-1 text-xs"><li className="flex items-center gap-2"><Paperclip className="size-3.5" />kasadoc-record.txt</li><li className="flex items-center gap-2"><Paperclip className="size-3.5" />kasadoc-fhir.json</li></ul>
      </div>
      <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setOpen(false)}>{t("email.close")}</Button><Button onClick={() => { onSent(t("email.sent", { to })); setOpen(false); }}><Mail />{t("email.confirm")}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
