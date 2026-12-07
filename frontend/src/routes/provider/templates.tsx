import { createFileRoute } from '@tanstack/react-router'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Sparkles } from 'lucide-react'
import { CrudTable } from '@/components/common/crud'
import { right } from '@/components/common/data-table'
import { PageHeader, StatCard, StatGrid } from '@/components/common/page'
import { StatusBadge } from '@/components/common/status-badge'
import { useList } from '@/lib/api'
import { FEATURES, templateIdOf } from '@/lib/workspace-config'

export const Route = createFileRoute('/provider/templates')({ component: IndustryTemplates })

const featureOptions = FEATURES.filter((f) => !f.locked).map((f) => ({ value: f.to, label: `${f.group} · ${f.label}` }))

function IndustryTemplates() {
  const templates = useList('industryTemplates').data
  const settings = useList('workspaceSettings').data
  const usage = (id: string) => settings.filter((s) => templateIdOf(s) === id).length
  const switchable = featureOptions.length

  return (
    <>
      <PageHeader
        title="Industry Templates"
        description="Starting configurations for new customer workspaces: which menus are on, terminology and initial master data. Choose one when activating a customer; the customer can fine-tune it afterwards."
      />
      <StatGrid cols={3}>
        <StatCard label="Templates" value={templates.length} hint={`${templates.filter((t) => t.active).length} active`} />
        <StatCard label="Workspaces configured" value={settings.length} />
        <StatCard label="Switchable menus" value={switchable} hint="core menus are always on" />
      </StatGrid>
      <Alert className="mt-4">
        <Sparkles />
        <AlertTitle>New industry = new template, not new code</AlertTitle>
        <AlertDescription>
          Add a template here (e.g. Hospital, Event Organizer, Software House), pick the menus it needs and the words it uses. It becomes available immediately when activating customers and in every workspace's Modules & Customization page.
        </AlertDescription>
      </Alert>
      <div className="mt-6">
        <CrudTable
          collection="industryTemplates"
          entityName="Template"
          canDelete
          defaults={{ active: true, disabledFeatures: [], lifecycle: [], projectCategories: [], teamRoles: [], costCategories: [], departments: [], projectLocation: false, projectUnits: false }}
          beforeSave={(v) => ({ ...v, projectLocation: !!v.projectLocation, projectUnits: !!v.projectUnits, active: !!v.active }) as never}
          columns={[
            {
              id: 'name',
              header: 'Template',
              accessorFn: (r) => r.name,
              cell: ({ row }) => (
                <div className="max-w-96">
                  <div className="font-medium">{row.original.name}</div>
                  <div className="line-clamp-2 text-xs text-muted-foreground">{row.original.description}</div>
                </div>
              ),
            },
            { id: 'menus', header: 'Menus on', accessorFn: (r) => switchable - r.disabledFeatures.length, ...right, cell: ({ getValue }) => `${getValue()} / ${switchable}` },
            { id: 'lifecycle', header: 'Lifecycle', accessorFn: (r) => r.lifecycle.length, cell: ({ row }) => <span className="line-clamp-2 max-w-72 text-xs">{row.original.lifecycle.join(' → ')}</span> },
            { id: 'fields', header: 'Project fields', accessorFn: (r) => [r.projectLocation && 'Location', r.projectUnits && 'Units'].filter(Boolean).join(', ') || '—' },
            { id: 'usage', header: 'Workspaces', accessorFn: (r) => usage(r.id), ...right },
            { id: 'status', header: 'Status', accessorFn: (r) => (r.active ? 'Active' : 'Inactive'), cell: ({ getValue }) => <StatusBadge status={getValue()} /> },
          ]}
          fields={[
            { name: 'name', label: 'Template name', required: true, placeholder: 'e.g. Hospital & Clinic' },
            { name: 'active', label: 'Available for new customers', type: 'switch' },
            { name: 'description', label: 'Description', type: 'textarea' },
            { name: 'disabledFeatures', label: 'Menus switched OFF by default (everything else is on, within the plan)', type: 'multiselect', options: featureOptions },
            { name: 'lifecycle', label: 'Project lifecycle stages', type: 'lines', required: true },
            { name: 'projectCategories', label: 'Project categories', type: 'lines' },
            { name: 'teamRoles', label: 'Project team roles', type: 'lines' },
            { name: 'costCategories', label: 'Initial cost categories', type: 'lines' },
            { name: 'departments', label: 'Initial departments', type: 'lines' },
            { name: 'projectLocation', label: 'Projects have a location', type: 'switch' },
            { name: 'projectUnits', label: 'Projects have a number of units', type: 'switch' },
          ]}
        />
      </div>
    </>
  )
}
