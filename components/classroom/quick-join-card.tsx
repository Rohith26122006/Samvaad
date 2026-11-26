import { KeyRound } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { JoinCodeForm } from "@/components/classroom/join-code-form";

export function QuickJoinCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-5 text-primary" aria-hidden="true" />
          Quick join
        </CardTitle>
        <CardDescription>Got a code from your teacher? Enter it to join their classroom.</CardDescription>
      </CardHeader>
      <CardContent>
        <JoinCodeForm idPrefix="quick" />
      </CardContent>
    </Card>
  );
}
