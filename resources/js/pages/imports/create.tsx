import { Form, Head, usePage } from '@inertiajs/react';
import { Download, Upload } from 'lucide-react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/lib/i18n';
import { analyse, template } from '@/routes/workspace/imports';

export default function ImportCreate({ maxRows }: { maxRows: number }) {
    const t = useT();
    const workspace = usePage().props.workspace!;
    const ws = { workspace: workspace.slug };

    return (
        <>
            <Head title={t('import_csv')} />
            <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-6">
                <h1 className="text-2xl font-semibold tracking-tight">
                    {t('import_title')}
                </h1>
                <p className="text-sm text-muted-foreground">
                    {t('import_intro')}
                </p>

                <section className="space-y-4 rounded-xl border p-4">
                    <Button variant="outline" asChild>
                        <a
                            href={template.url(ws)}
                            data-test="download-template"
                        >
                            <Download />
                            {t('import_template')}
                        </a>
                    </Button>

                    <Form
                        {...analyse.form(ws)}
                        encType="multipart/form-data"
                        disableWhileProcessing
                        className="grid gap-3"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="file">
                                        {t('import_choose')}
                                    </Label>
                                    <Input
                                        id="file"
                                        name="file"
                                        type="file"
                                        accept=".csv,text/csv"
                                        required
                                    />
                                    <InputError message={errors.file} />
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {t('import_columns_help')} · ≤ {maxRows}{' '}
                                    {t('import_rows')}
                                </p>
                                <div>
                                    <Button
                                        type="submit"
                                        disabled={!workspace.canWrite}
                                        data-test="analyse-import"
                                    >
                                        {processing ? <Spinner /> : <Upload />}
                                        {t('import_analyse')}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                    {!workspace.canWrite && (
                        <p className="text-xs text-muted-foreground">
                            {t('read_only')}
                        </p>
                    )}
                </section>
            </div>
        </>
    );
}
