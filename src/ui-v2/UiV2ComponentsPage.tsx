import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

export default function UiV2ComponentsPage() {
  return (
    <div className="min-h-screen bg-slate-50 p-6" style={{ fontFamily: 'Roboto, sans-serif' }}>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">AIMSCAMS UI V2 component showcase</h1>
          <p className="text-sm text-slate-500 mt-1">Development-only reference for official shadcn components mapped to AIMSCAMS tokens.</p>
        </div>
        <Card className="border-slate-200 shadow-sm">
          <CardHeader><CardTitle className="text-base">Buttons</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button disabled>Disabled</Button>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardHeader><CardTitle className="text-base">Inputs / badges</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="max-w-sm"><Input placeholder="Search" /></div>
            <div className="flex gap-2"><Badge>Default</Badge><Badge variant="secondary">Secondary</Badge><Badge variant="outline">Outline</Badge></div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardHeader><CardTitle className="text-base">Tabs</CardTitle></CardHeader>
          <CardContent>
            <Tabs defaultValue="one">
              <TabsList><TabsTrigger value="one">Overview</TabsTrigger><TabsTrigger value="two">Members</TabsTrigger><TabsTrigger value="three">Loans</TabsTrigger></TabsList>
              <TabsContent value="one" className="pt-4 text-sm text-slate-600">Overview tab content.</TabsContent>
              <TabsContent value="two" className="pt-4 text-sm text-slate-600">Members tab content.</TabsContent>
              <TabsContent value="three" className="pt-4 text-sm text-slate-600">Loans tab content.</TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
