"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { getDocs, query, orderBy } from "firebase/firestore";
import { safeCollection } from "@/lib/firebase";
import { fetchWithAuth } from "@/lib/fetchWithAuth";
import { useAuth } from "@/contexts/AuthContext";
import { Department, UserRole, LifeGroup, Institution } from "@/types";
import {
  roleLabels,
  canManageMembers,
  canManageDeptMembers,
  canChangeUserRoles,
  canDeleteMembers,
  getAssignableRoles,
} from "@/lib/permissions";
import { useToast } from "@/hooks/use-toast";
import { ROPS_LEADER_LABEL } from "@/lib/access-control";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LoadingSpinner, PageLoader } from "@/components/shared/LoadingSpinner";
import { PageHeader } from "@/components/shared/PageHeader";
import { SectionHeading } from "@/components/shared/SectionHeading";
import { EmptyState } from "@/components/shared/EmptyState";
import {
  Save,
  Trash2,
  Shield,
  UserX,
  UserCheck,
  X,
  UserCog,
  Tent,
} from "lucide-react";

// Roles are now filtered dynamically based on caller via getAssignableRoles

const LIFE_GROUP_LABELS: Record<LifeGroup, string> = {
  BRIDGE: "Bridge (15-20 years)",
  ANCHOR: "Anchor (21-25 years)",
  CORNERSTONE: "Cornerstone (26+ years)",
};

interface MemberData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  departmentIds: string[];
  leadsDepartmentIds: string[];
  isRopsLeader: boolean;
  isActive: boolean;
  lifeGroup: LifeGroup | null;
  isStudent: boolean;
  institutionId: string | null;
}

export default function EditMemberPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { userData } = useAuth();
  const { toast } = useToast();

  const [member, setMember] = useState<MemberData | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  // Form state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("MEMBER");
  const [selectedDeptIds, setSelectedDeptIds] = useState<string[]>([]);
  const [leadsDeptIds, setLeadsDeptIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [isRopsLeader, setIsRopsLeader] = useState(false);
  const [lifeGroup, setLifeGroup] = useState<LifeGroup | "">("");
  const [isStudent, setIsStudent] = useState(false);
  const [institutionId, setInstitutionId] = useState("");

  // Validation
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    async function fetchData() {
      try {
        // Fetch member
        const memberRes = await fetchWithAuth(`/api/members/${id}`);
        if (!memberRes.ok) {
          throw new Error("Member not found");
        }
        const memberData = await memberRes.json();
        const m = memberData.user as MemberData;
        setMember(m);
        setName(m.name);
        setEmail(m.email);
        setPhone(m.phone || "");
        setRole(m.role);
        setSelectedDeptIds(m.departmentIds || []);
        setLeadsDeptIds(m.leadsDepartmentIds || []);
        setIsActive(m.isActive);
        setIsRopsLeader(m.isRopsLeader === true);
        setLifeGroup(m.lifeGroup || "");
        setIsStudent(m.isStudent || false);
        setInstitutionId(m.institutionId || "");

        // Fetch departments
        try {
          const deptsQuery = query(safeCollection("departments"), orderBy("order"));
          const deptsSnapshot = await getDocs(deptsQuery);
          const deptsData = deptsSnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
              id: doc.id,
              name: data.name,
              description: data.description || null,
              icon: data.icon || "Users",
              order: data.order || 0,
              createdAt: data.createdAt?.toDate?.() || new Date(),
            } as Department;
          });
          setDepartments(deptsData);
        } catch (deptError) {
          console.error("Error fetching departments:", deptError);
        }

        // Fetch institutions
        try {
          const instRes = await fetchWithAuth("/api/institutions");
          if (instRes.ok) {
            const instJson = await instRes.json();
            const instData: Institution[] = instJson.institutions
              .filter((inst: Institution) => inst.isActive !== false)
              .map((inst: Institution) => ({
                ...inst,
                createdAt: new Date(inst.createdAt),
              }));
            setInstitutions(instData);
          }
        } catch (instError) {
          console.error("Error fetching institutions:", instError);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
        toast({
          title: "Error",
          description: "Failed to load member data",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [id, toast]);

  function validate(): boolean {
    const newErrors: Record<string, string> = {};

    if (!name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!email.trim()) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      newErrors.email = "Enter a valid email address";
    }

    if (phone && !/^[\d\s+()-]{7,20}$/.test(phone)) {
      newErrors.phone = "Enter a valid phone number";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!validate()) return;
    if (!userData || !member) return;

    setSubmitting(true);

    try {
      const response = await fetchWithAuth(`/api/members/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim() || null,
          role,
          departmentIds: selectedDeptIds,
          leadsDepartmentIds: leadsDeptIds,
          isRopsLeader,
          isActive,
          lifeGroup: lifeGroup || null,
          isStudent,
          institutionId: isStudent ? institutionId || null : null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to update member");
      }

      toast({
        title: "Member updated",
        description: `${name} has been updated successfully.`,
        variant: "success",
      });

      router.push("/manage/members");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Something went wrong";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!userData || !member) return;

    setDeleting(true);

    try {
      const response = await fetchWithAuth(
        `/api/members/${id}`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to delete member");
      }

      toast({
        title: "Member deleted",
        description: `${member.name} has been removed.`,
        variant: "success",
      });

      router.push("/manage/members");
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : "Something went wrong";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  }

  function toggleDepartment(deptId: string) {
    setSelectedDeptIds((prev) => {
      const next = prev.includes(deptId)
        ? prev.filter((d) => d !== deptId)
        : [...prev, deptId];
      // Also remove from leads if unchecked from departments
      if (!next.includes(deptId)) {
        setLeadsDeptIds((ld) => ld.filter((d) => d !== deptId));
      }
      return next;
    });
  }

  function toggleLeadsDepartment(deptId: string) {
    setLeadsDeptIds((prev) =>
      prev.includes(deptId)
        ? prev.filter((d) => d !== deptId)
        : [...prev, deptId]
    );
  }

  function handleToggleActive() {
    setIsActive((prev) => !prev);
  }

  const hasAccess = userData && (canManageMembers(userData.role) || canManageDeptMembers(userData.role));
  const canEditRole = userData && canChangeUserRoles(userData.role);
  const canDelete = userData && canDeleteMembers(userData.role);
  const assignableRoles = userData ? getAssignableRoles(userData.role) : [];

  if (loading) {
    return <PageLoader />;
  }

  if (!hasAccess) {
    return (
      <EmptyState
        icon={Shield}
        title="Access denied"
        description="You do not have permission to edit members."
        tone="clay"
        className="py-20"
      />
    );
  }

  if (!member) {
    return (
      <EmptyState
        icon={UserCog}
        title="Member not found"
        description="The requested member could not be found."
        tone="clay"
        className="py-20"
        action={
          <Link href="/manage/members">
            <Button variant="outline">Back to Members</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        backHref="/manage/members"
        icon={UserCog}
        tone="periwinkle"
        title="Edit Member"
        description={`Update ${member.name}'s profile`}
        actions={
          <Badge
            variant={isActive ? "success" : "destructive"}
            className="text-sm"
          >
            {isActive ? "Active" : "Inactive"}
          </Badge>
        }
      />

      {/* Form */}
      <form onSubmit={handleSubmit}>
        <div className="space-y-6">
          {/* Basic Details */}
          <Card>
            <CardHeader>
              <SectionHeading>Basic Details</SectionHeading>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Name */}
              <div className="space-y-2">
                <Label htmlFor="name">
                  Full Name <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name)
                      setErrors((prev) => ({ ...prev, name: "" }));
                  }}
                  placeholder="Enter full name"
                  className={errors.name ? "border-red-500" : ""}
                />
                {errors.name && (
                  <p className="text-sm text-red-500">{errors.name}</p>
                )}
              </div>

              {/* Email */}
              <div className="space-y-2">
                <Label htmlFor="email">
                  Email Address <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email)
                      setErrors((prev) => ({ ...prev, email: "" }));
                  }}
                  placeholder="Enter email address"
                  className={errors.email ? "border-red-500" : ""}
                />
                {errors.email && (
                  <p className="text-sm text-red-500">{errors.email}</p>
                )}
              </div>

              {/* Phone */}
              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone)
                      setErrors((prev) => ({ ...prev, phone: "" }));
                  }}
                  placeholder="Enter phone number (optional)"
                  className={errors.phone ? "border-red-500" : ""}
                />
                {errors.phone && (
                  <p className="text-sm text-red-500">{errors.phone}</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Role & Status */}
          <Card>
            <CardHeader>
              <SectionHeading>Role &amp; Status</SectionHeading>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Role */}
              <div className="space-y-2">
                <Label htmlFor="role">Role</Label>
                {canEditRole ? (
                  <Select
                    value={role}
                    onValueChange={(value) => setRole(value as UserRole)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent>
                      {assignableRoles.map((r) => (
                        <SelectItem key={r} value={r}>
                          {roleLabels[r]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <div>
                    <Badge variant="secondary" className="text-sm">
                      {roleLabels[role]}
                    </Badge>
                    <p className="text-xs text-clay-400 mt-1">
                      Only admins and above can change user roles.
                    </p>
                  </div>
                )}
              </div>

              <Separator />

              {/* ROPs Leader designation — on top of the role, not instead of it */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold-dark">
                    <Tent className="h-4 w-4" />
                  </span>
                  <div>
                    <Label>{ROPS_LEADER_LABEL}</Label>
                    <p className="text-sm text-clay-500 mt-1">
                      Gives full access to the ROPs Camp platform — registrations,
                      payments, follow-up calls, check-in, meals, announcements,
                      sponsorships and exit-pass sign-offs — without making them an
                      admin. Their role above stays the same. Only the Chairperson
                      can give the final exit-pass approval or delete registrations.
                    </p>
                    {["SUPER_ADMIN", "VICE_CHAIRPERSON", "ADMIN"].includes(role) && (
                      <p className="text-xs text-clay-400 mt-1">
                        This member&rsquo;s role already includes ROPs Camp access.
                      </p>
                    )}
                  </div>
                </div>
                {canEditRole ? (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isRopsLeader}
                    aria-label={`${ROPS_LEADER_LABEL}`}
                    onClick={() => setIsRopsLeader((v) => !v)}
                    className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      isRopsLeader ? "bg-gold" : "bg-clay-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        isRopsLeader ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                ) : (
                  <Badge variant={isRopsLeader ? "gold" : "secondary"} className="mt-1 shrink-0">
                    {isRopsLeader ? "Yes" : "No"}
                  </Badge>
                )}
              </div>

              <Separator />

              {/* Active/Inactive Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <Label>Account Status</Label>
                  <p className="text-sm text-clay-500 mt-1">
                    {isActive
                      ? "This member can sign in and access the system."
                      : "This member is deactivated and cannot sign in."}
                  </p>
                </div>
                <Button
                  type="button"
                  variant={isActive ? "outline" : "gold"}
                  size="sm"
                  className="gap-2"
                  onClick={handleToggleActive}
                >
                  {isActive ? (
                    <>
                      <UserX className="h-4 w-4" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" />
                      Activate
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Life Group & Student Info */}
          <Card>
            <CardHeader>
              <SectionHeading>Life Group &amp; Student Info</SectionHeading>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Life Group */}
              <div className="space-y-2">
                <Label htmlFor="lifeGroup">Life Group</Label>
                <Select
                  value={lifeGroup || "none"}
                  onValueChange={(value) =>
                    setLifeGroup(value === "none" ? "" : (value as LifeGroup))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Life Group (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {(Object.keys(LIFE_GROUP_LABELS) as LifeGroup[]).map((key) => (
                      <SelectItem key={key} value={key}>
                        {LIFE_GROUP_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Student Toggle */}
              <div className="space-y-2">
                <div className="flex items-center gap-3">
                  <Label className="cursor-pointer">Is this member a student?</Label>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isStudent}
                    onClick={() => {
                      setIsStudent(!isStudent);
                      if (isStudent) setInstitutionId("");
                    }}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      isStudent ? "bg-gold" : "bg-clay-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        isStudent ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Institution (shown if student) */}
              {isStudent && (
                <div className="space-y-2">
                  <Label htmlFor="institution">Institution</Label>
                  <Select
                    value={institutionId}
                    onValueChange={setInstitutionId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select institution" />
                    </SelectTrigger>
                    <SelectContent>
                      {institutions.map((inst) => (
                        <SelectItem key={inst.id} value={inst.id}>
                          {inst.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Departments */}
          <Card>
            <CardHeader>
              <SectionHeading>Departments</SectionHeading>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-clay-500">
                Select the departments this member belongs to. You can also
                designate them as a department lead.
              </p>

              {/* Selected departments display */}
              {selectedDeptIds.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedDeptIds.map((deptId) => {
                    const dept = departments.find((d) => d.id === deptId);
                    const isLead = leadsDeptIds.includes(deptId);
                    return (
                      <Badge
                        key={deptId}
                        variant={isLead ? "gold" : "secondary"}
                        className="gap-1 cursor-pointer"
                        onClick={() => toggleDepartment(deptId)}
                      >
                        {dept?.name || deptId}
                        {isLead && " (Lead)"}
                        <X className="h-3 w-3" />
                      </Badge>
                    );
                  })}
                </div>
              )}

              {/* Department grid */}
              {departments.length === 0 ? (
                <p className="text-sm text-clay-400">
                  No departments available.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {departments.map((dept) => {
                    const isSelected = selectedDeptIds.includes(dept.id);
                    const isLead = leadsDeptIds.includes(dept.id);
                    return (
                      <div
                        key={dept.id}
                        className={`rounded-lg border px-4 py-3 transition-colors ${
                          isSelected
                            ? "border-gold bg-gold/10"
                            : "border-clay-100/70 bg-white/70 hover:border-clay-300 hover:bg-clay-50"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => toggleDepartment(dept.id)}
                            className="flex items-center gap-3 flex-1 text-left"
                          >
                            <div
                              className={`h-4 w-4 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                                isSelected
                                  ? "border-gold bg-gold"
                                  : "border-clay-300"
                              }`}
                            >
                              {isSelected && (
                                <svg
                                  className="h-3 w-3 text-white"
                                  viewBox="0 0 12 12"
                                  fill="none"
                                >
                                  <path
                                    d="M10 3L4.5 8.5L2 6"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </div>
                            <span
                              className={`text-sm font-medium ${
                                isSelected ? "text-clay-700" : "text-clay-600"
                              }`}
                            >
                              {dept.name}
                            </span>
                          </button>

                          {isSelected && (
                            <button
                              type="button"
                              onClick={() => toggleLeadsDepartment(dept.id)}
                              className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                                isLead
                                  ? "bg-gold text-white border-gold"
                                  : "border-clay-300 text-clay-500 hover:border-gold hover:text-gold"
                              }`}
                            >
                              {isLead ? "Lead" : "Set Lead"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
            {/* Delete */}
            <div>
              {canDelete && (
                <Dialog
                  open={showDeleteDialog}
                  onOpenChange={setShowDeleteDialog}
                >
                  <DialogTrigger asChild>
                    <Button
                      type="button"
                      variant="destructive"
                      className="gap-2"
                    >
                      <Trash2 className="h-4 w-4" />
                      Delete Member
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Delete Member</DialogTitle>
                      <DialogDescription>
                        Are you sure you want to delete{" "}
                        <strong>{member.name}</strong>? This will permanently
                        remove their account and all associated data. This action
                        cannot be undone.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setShowDeleteDialog(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        variant="destructive"
                        onClick={handleDelete}
                        disabled={deleting}
                        className="gap-2"
                      >
                        {deleting ? (
                          <LoadingSpinner size="sm" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                        {deleting ? "Deleting..." : "Delete"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              )}
            </div>

            {/* Save / Cancel */}
            <div className="flex items-center gap-3">
              <Link href="/manage/members">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={submitting} className="gap-2">
                {submitting ? (
                  <LoadingSpinner size="sm" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {submitting ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
