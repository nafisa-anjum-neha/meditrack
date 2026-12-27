import { useMemo, useState } from "react";
import { FlaskConical, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import {
  useCategories,
  useCreateCategory,
  useCreateTest,
  useDeleteCategory,
  useDeleteTest,
  useMyTests,
  useUpdateTest,
} from "../../hooks/useCenters";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card";
import { ConfirmDialog } from "../../components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/dialog";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { FormField } from "../../components/ui/form-field";
import { Input, Textarea } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Skeleton, TableSkeleton } from "../../components/ui/skeleton";
import { Switch } from "../../components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table";
import { formatCurrency } from "../../lib/format";
import { errorMessage } from "../../lib/api";
import type { DiagnosticTest, TestCategory } from "../../types/api";

interface TestFormState {
  categoryId: string;
  name: string;
  code: string;
  price: string;
  durationMinutes: string;
  preparationInstructions: string;
  active: boolean;
}

const EMPTY_TEST_FORM: TestFormState = {
  categoryId: "",
  name: "",
  code: "",
  price: "",
  durationMinutes: "",
  preparationInstructions: "",
  active: true,
};

export function CatalogPage() {
  const [tab, setTab] = useState("categories");

  const categories = useCategories();
  const tests = useMyTests({ size: 100 });

  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();
  const createTest = useCreateTest();
  const updateTest = useUpdateTest();
  const deleteTest = useDeleteTest();

  // Category dialog
  const [catOpen, setCatOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catDescription, setCatDescription] = useState("");
  const [catError, setCatError] = useState("");
  const [catDelete, setCatDelete] = useState<TestCategory | null>(null);

  // Test dialog
  const [testOpen, setTestOpen] = useState(false);
  const [editingTest, setEditingTest] = useState<DiagnosticTest | null>(null);
  const [testForm, setTestForm] = useState<TestFormState>(EMPTY_TEST_FORM);
  const [testErrors, setTestErrors] = useState<Partial<Record<keyof TestFormState, string>>>({});
  const [testFormError, setTestFormError] = useState("");
  const [testDelete, setTestDelete] = useState<DiagnosticTest | null>(null);

  const categoryList = categories.data ?? [];
  const testList = tests.data?.content ?? [];

  const categoryNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const category of categoryList) map.set(category.id, category.name);
    return map;
  }, [categoryList]);

  function openCreateCategory(): void {
    setCatName("");
    setCatDescription("");
    setCatError("");
    setCatOpen(true);
  }

  async function submitCategory(): Promise<void> {
    setCatError("");
    if (!catName.trim()) {
      setCatError("Category name is required.");
      return;
    }
    try {
      await createCategory.mutateAsync({
        name: catName.trim(),
        description: catDescription.trim() || undefined,
      });
      setCatOpen(false);
    } catch (error) {
      setCatError(errorMessage(error));
    }
  }

  function openCreateTest(): void {
    setEditingTest(null);
    setTestForm({
      ...EMPTY_TEST_FORM,
      categoryId: categoryList[0]?.id ?? "",
    });
    setTestErrors({});
    setTestFormError("");
    setTestOpen(true);
  }

  function openEditTest(test: DiagnosticTest): void {
    setEditingTest(test);
    setTestForm({
      categoryId: test.categoryId ?? "",
      name: test.name,
      code: test.code ?? "",
      price: String(test.price ?? ""),
      durationMinutes: test.durationMinutes != null ? String(test.durationMinutes) : "",
      preparationInstructions: test.preparationInstructions ?? "",
      active: test.active,
    });
    setTestErrors({});
    setTestFormError("");
    setTestOpen(true);
  }

  function setTestField<K extends keyof TestFormState>(key: K, value: TestFormState[K]): void {
    setTestForm((prev) => ({ ...prev, [key]: value }));
    setTestErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function validateTestForm(): boolean {
    const errors: Partial<Record<keyof TestFormState, string>> = {};
    if (!testForm.categoryId) errors.categoryId = "Pick a category.";
    if (!testForm.name.trim()) errors.name = "Test name is required.";
    const price = Number(testForm.price);
    if (testForm.price.trim() === "" || Number.isNaN(price) || price < 0) {
      errors.price = "Enter a valid price.";
    }
    if (testForm.durationMinutes.trim() !== "") {
      const duration = Number(testForm.durationMinutes);
      if (Number.isNaN(duration) || duration <= 0) errors.durationMinutes = "Enter minutes.";
    }
    setTestErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function submitTest(): Promise<void> {
    setTestFormError("");
    if (!validateTestForm()) return;
    const payload = {
      categoryId: testForm.categoryId,
      name: testForm.name.trim(),
      code: testForm.code.trim(),
      price: Number(testForm.price),
      durationMinutes: testForm.durationMinutes.trim() ? Number(testForm.durationMinutes) : undefined,
      preparationInstructions: testForm.preparationInstructions.trim() || undefined,
      active: testForm.active,
    };
    try {
      if (editingTest) {
        await updateTest.mutateAsync({ id: editingTest.id, payload });
      } else {
        await createTest.mutateAsync(payload);
      }
      setTestOpen(false);
    } catch (error) {
      setTestFormError(errorMessage(error));
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catalog"
        description="Organize your diagnostic tests into categories patients can browse."
      />

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="categories">
            <Tags /> Categories
          </TabsTrigger>
          <TabsTrigger value="tests">
            <FlaskConical /> Tests
          </TabsTrigger>
        </TabsList>

        {/* ---------------- categories ---------------- */}
        <TabsContent value="categories" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{categoryList.length}</span> categor
              {categoryList.length === 1 ? "y" : "ies"}
            </p>
            <Button onClick={openCreateCategory}>
              <Plus /> New category
            </Button>
          </div>

          {categories.isLoading && <Skeleton className="h-40 w-full" />}
          {categories.error && (
            <ErrorState
              message="Could not load categories."
              onRetry={() => void categories.refetch()}
            />
          )}
          {!categories.isLoading && !categories.error && categoryList.length === 0 && (
            <EmptyState
              icon={Tags}
              title="No categories yet"
              description="Create a category like “Blood tests” or “Imaging” to group your tests."
              action={
                <Button onClick={openCreateCategory}>
                  <Plus /> New category
                </Button>
              }
            />
          )}

          {categoryList.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categoryList.map((category) => (
                <Card key={category.id}>
                  <CardHeader className="flex-row items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{category.name}</CardTitle>
                      {category.description && (
                        <CardDescription className="mt-1">{category.description}</CardDescription>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCatDelete(category)}
                      className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-red-600"
                      aria-label={`Delete ${category.name}`}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground">
                      {testList.filter((test) => test.categoryId === category.id).length} test
                      {testList.filter((test) => test.categoryId === category.id).length === 1 ? "" : "s"} in your catalog
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ---------------- tests ---------------- */}
        <TabsContent value="tests" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{testList.length}</span> test
              {testList.length === 1 ? "" : "s"} published
            </p>
            <Button onClick={openCreateTest} disabled={categoryList.length === 0}>
              <Plus /> New test
            </Button>
          </div>

          {categoryList.length === 0 && !categories.isLoading && (
            <EmptyState
              icon={Tags}
              title="Create a category first"
              description="Tests belong to a category — add one on the Categories tab."
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setTab("categories");
                    openCreateCategory();
                  }}
                >
                  <Plus /> New category
                </Button>
              }
            />
          )}

          {categoryList.length > 0 && tests.isLoading && <TableSkeleton rows={6} />}
          {categoryList.length > 0 && tests.error && (
            <ErrorState message="Could not load tests." onRetry={() => void tests.refetch()} />
          )}
          {categoryList.length > 0 && !tests.isLoading && !tests.error && testList.length === 0 && (
            <EmptyState
              icon={FlaskConical}
              title="No tests yet"
              description="Publish your first test so patients can find and book it."
              action={
                <Button onClick={openCreateTest}>
                  <Plus /> New test
                </Button>
              }
            />
          )}

          {testList.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Test</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Duration</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {testList.map((test) => (
                      <TableRow key={test.id}>
                        <TableCell className="font-medium">{test.name}</TableCell>
                        <TableCell className="text-muted-foreground">{test.code || "—"}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {test.categoryName ?? categoryNameById.get(test.categoryId ?? "") ?? "—"}
                        </TableCell>
                        <TableCell>{formatCurrency(test.price)}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {test.durationMinutes ? `${test.durationMinutes} min` : "—"}
                        </TableCell>
                        <TableCell>
                          <span
                            className={
                              test.active
                                ? "inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : "inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                            }
                          >
                            {test.active ? "Active" : "Hidden"}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEditTest(test)}
                              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                              aria-label={`Edit ${test.name}`}
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTestDelete(test)}
                              className="rounded-lg p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-red-600"
                              aria-label={`Delete ${test.name}`}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* create category dialog */}
      <Dialog open={catOpen} onOpenChange={setCatOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New category</DialogTitle>
            <DialogDescription>Group related tests so patients can browse easily.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {catError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {catError}
              </p>
            )}
            <FormField htmlFor="cat-name" label="Name" required>
              <Input
                id="cat-name"
                placeholder="e.g. Blood tests"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
            </FormField>
            <FormField htmlFor="cat-description" label="Description">
              <Textarea
                id="cat-description"
                placeholder="Optional short description"
                value={catDescription}
                onChange={(e) => setCatDescription(e.target.value)}
              />
            </FormField>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatOpen(false)}>
              Cancel
            </Button>
            <Button loading={createCategory.isPending} onClick={() => void submitCategory()}>
              Create category
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* create/edit test dialog */}
      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingTest ? "Edit test" : "New test"}</DialogTitle>
            <DialogDescription>
              {editingTest ? "Update the test details." : "Publish a test patients can book."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {testFormError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300">
                {testFormError}
              </p>
            )}
            <FormField htmlFor="test-category" label="Category" required error={testErrors.categoryId}>
              <Select value={testForm.categoryId} onValueChange={(value) => setTestField("categoryId", value)}>
                <SelectTrigger id="test-category" aria-label="Category">
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent>
                  {categoryList.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField htmlFor="test-name" label="Name" required error={testErrors.name}>
                <Input
                  id="test-name"
                  placeholder="e.g. Complete Blood Count"
                  value={testForm.name}
                  onChange={(e) => setTestField("name", e.target.value)}
                />
              </FormField>
              <FormField htmlFor="test-code" label="Code">
                <Input
                  id="test-code"
                  placeholder="e.g. CBC"
                  value={testForm.code}
                  onChange={(e) => setTestField("code", e.target.value)}
                />
              </FormField>
              <FormField htmlFor="test-price" label="Price" required error={testErrors.price}>
                <Input
                  id="test-price"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 499"
                  value={testForm.price}
                  onChange={(e) => setTestField("price", e.target.value)}
                />
              </FormField>
              <FormField
                htmlFor="test-duration"
                label="Duration (minutes)"
                error={testErrors.durationMinutes}
              >
                <Input
                  id="test-duration"
                  type="number"
                  min={1}
                  placeholder="e.g. 15"
                  value={testForm.durationMinutes}
                  onChange={(e) => setTestField("durationMinutes", e.target.value)}
                />
              </FormField>
            </div>
            <FormField htmlFor="test-prep" label="Preparation instructions">
              <Textarea
                id="test-prep"
                placeholder="e.g. Fast for 8 hours before the test"
                value={testForm.preparationInstructions}
                onChange={(e) => setTestField("preparationInstructions", e.target.value)}
              />
            </FormField>
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-3">
              <div>
                <Label htmlFor="test-active">Active</Label>
                <p className="text-xs text-muted-foreground">Visible and bookable by patients.</p>
              </div>
              <Switch
                id="test-active"
                checked={testForm.active}
                onCheckedChange={(checked) => setTestField("active", checked)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTestOpen(false)}>
              Cancel
            </Button>
            <Button loading={createTest.isPending || updateTest.isPending} onClick={() => void submitTest()}>
              {editingTest ? "Save changes" : "Create test"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={catDelete !== null}
        onOpenChange={(open) => !open && setCatDelete(null)}
        title="Delete this category?"
        description={
          catDelete
            ? `"${catDelete.name}" will be removed. Categories with existing tests cannot be deleted.`
            : undefined
        }
        confirmLabel="Delete"
        destructive
        loading={deleteCategory.isPending}
        onConfirm={async () => {
          if (!catDelete) return;
          await deleteCategory.mutateAsync(catDelete.id);
          setCatDelete(null);
        }}
      />

      <ConfirmDialog
        open={testDelete !== null}
        onOpenChange={(open) => !open && setTestDelete(null)}
        title="Delete this test?"
        description={testDelete ? `"${testDelete.name}" will be removed from your catalog.` : undefined}
        confirmLabel="Delete"
        destructive
        loading={deleteTest.isPending}
        onConfirm={async () => {
          if (!testDelete) return;
          await deleteTest.mutateAsync(testDelete.id);
          setTestDelete(null);
        }}
      />
    </div>
  );
}
