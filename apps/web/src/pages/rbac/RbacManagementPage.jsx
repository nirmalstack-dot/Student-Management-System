import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Shield, Users, CheckSquare, UserPlus } from 'lucide-react';
import { registerUserSchema, roleSchema } from '@edunexus/validators';
import { ACTIONS, MODULES, ROLE_LABELS } from '@edunexus/constants';
import { apiClient, getErrorMessage } from '@/lib/apiClient';
import { useToast } from '@/context/ToastContext';
import { useListQuery } from '@/hooks/useListQuery';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable } from '@/components/common/DataTable';
import { CommonFilterBar } from '@/components/common/Filters';
import { FormDialog } from '@/components/common/Dialogs';
import { StatusBadge } from '@/components/common/StatusBadge';
import { PermissionGuard } from '@/components/common/PermissionGuard';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Label, Select } from '@/components/ui/FormControls';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';

export function RbacManagementPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('roles');
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedPermIds, setSelectedPermIds] = useState([]);
  const [users, setUsers] = useState([]);
  const [usersMeta, setUsersMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savingPerms, setSavingPerms] = useState(false);

  const usersQuery = useListQuery({
    initialFilters: { roleKey: '', isActive: '' },
    initialSortBy: 'createdAt',
    initialSortOrder: 'desc',
    initialLimit: 15,
  });

  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [userDialogOpen, setUserDialogOpen] = useState(false);

  const roleForm = useForm({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: '', key: '', description: '', scope: 'college' },
  });

  const userForm = useForm({
    resolver: zodResolver(registerUserSchema),
    defaultValues: { name: '', email: '', password: '', phone: '', roleKey: 'sub_admin' },
  });

  const fetchRbacData = async () => {
    setLoading(true);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        apiClient.get('/rbac/roles'),
        apiClient.get('/rbac/permissions'),
      ]);
      const roleList = rolesRes.data.data || [];
      setRoles(roleList);
      setPermissions(permsRes.data.data || []);
      if (roleList.length > 0 && !selectedRole) {
        const defaultRole = roleList.find((r) => r.key === 'sub_admin') || roleList[0];
        setSelectedRole(defaultRole);
        setSelectedPermIds(defaultRole.permissions.map((p) => p._id));
      }
    } catch (err) {
      toast.error('Failed to load RBAC data', getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = useCallback(async () => {
    try {
      const res = await apiClient.get('/rbac/users', { params: usersQuery.queryParams });
      setUsers(res.data.data || []);
      setUsersMeta(res.data.meta || null);
    } catch (err) {
      toast.error('Failed to load users', getErrorMessage(err));
    }
  }, [usersQuery.queryParams]);

  useEffect(() => {
    fetchRbacData();
  }, []);

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers();
    }
  }, [activeTab, fetchUsers]);

  const selectRole = (role) => {
    setSelectedRole(role);
    setSelectedPermIds(role.permissions.map((p) => p._id));
  };

  const togglePerm = (permId) => {
    if (selectedRole?.key === 'super_admin') return;
    setSelectedPermIds((prev) =>
      prev.includes(permId) ? prev.filter((id) => id !== permId) : [...prev, permId]
    );
  };

  const savePermissions = async () => {
    if (!selectedRole) return;
    setSavingPerms(true);
    try {
      const res = await apiClient.put(`/rbac/roles/${selectedRole._id}/permissions`, {
        permissionIds: selectedPermIds,
      });
      const updatedRoles = res.data.data || [];
      setRoles(updatedRoles);
      const refreshed = updatedRoles.find((r) => r._id === selectedRole._id);
      if (refreshed) setSelectedRole(refreshed);
      toast.success('Permissions Updated', `Saved permissions for ${selectedRole.name}`);
    } catch (err) {
      toast.error('Save Failed', getErrorMessage(err));
    } finally {
      setSavingPerms(false);
    }
  };

  const handleCreateRole = async (values) => {
    try {
      const res = await apiClient.post('/rbac/roles', values);
      setRoles(res.data.data || []);
      setRoleDialogOpen(false);
      roleForm.reset();
      toast.success('Role Created', `${values.name} added to RBAC registry`);
    } catch (err) {
      toast.error('Create Failed', getErrorMessage(err));
    }
  };

  const handleCreateUser = async (values) => {
    try {
      await apiClient.post('/rbac/users', values);
      setUserDialogOpen(false);
      userForm.reset();
      toast.success('User Account Created', `${values.email} can now sign in`);
      fetchUsers();
    } catch (err) {
      toast.error('Create Failed', getErrorMessage(err));
    }
  };

  const handleToggleUserStatus = async (userRow) => {
    try {
      await apiClient.patch(`/rbac/users/${userRow._id}/status`, {
        isActive: !userRow.isActive,
      });
      toast.success('Status Updated', `${userRow.name} is now ${!userRow.isActive ? 'active' : 'inactive'}`);
      fetchUsers();
    } catch (err) {
      toast.error('Update Failed', getErrorMessage(err));
    }
  };

  const permLookup = new Map(permissions.map((p) => [`${p.module}:${p.action}`, p]));
  const allModules = Object.values(MODULES);
  const allActions = Object.values(ACTIONS);

  const userColumns = [
    {
      key: 'name',
      label: 'User',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900 dark:text-white">{row.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'roleKey',
      label: 'Role',
      render: (row) => (
        <Badge variant="primary">{row.roleId?.name || ROLE_LABELS[row.roleKey] || row.roleKey}</Badge>
      ),
    },
    {
      key: 'department',
      label: 'Department / Scope',
      render: (row) => (
        <span className="text-xs text-slate-500 dark:text-slate-300">
          {row.departmentId?.name || row.roleId?.scope || '-'}
        </span>
      ),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => <StatusBadge status={row.isActive ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => (
        <Button
          size="xs"
          variant={row.isActive ? 'outline' : 'success'}
          onClick={() => handleToggleUserStatus(row)}
        >
          {row.isActive ? 'Deactivate' : 'Activate'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles, Permissions & Users"
        description="Dynamic Role-Based Access Control matrix with granular module permissions and user role assignments."
        breadcrumbs={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'RBAC' }]}
        actions={
          <div className="flex items-center gap-2">
            <PermissionGuard module={MODULES.ROLES} action={ACTIONS.CREATE}>
              <Button variant="outline" size="sm" onClick={() => setRoleDialogOpen(true)}>
                <Plus className="h-4 w-4" /> New Role
              </Button>
            </PermissionGuard>
            <PermissionGuard module={MODULES.USERS} action={ACTIONS.CREATE}>
              <Button size="sm" onClick={() => setUserDialogOpen(true)}>
                <UserPlus className="h-4 w-4" /> Add User
              </Button>
            </PermissionGuard>
          </div>
        }
      />

      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { value: 'roles', label: 'Role-Permission Matrix', icon: Shield },
          { value: 'users', label: 'User Directory & Mapping', icon: Users },
        ]}
      />

      {activeTab === 'roles' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-4">
            <CardHeader>
              <CardTitle>System & Custom Roles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {loading ? (
                <p className="text-xs text-slate-400">Loading roles...</p>
              ) : (
                roles.map((role) => {
                  const active = selectedRole?._id === role._id;
                  return (
                    <button
                      key={role._id}
                      type="button"
                      onClick={() => selectRole(role)}
                      className={`w-full text-left rounded-xl p-3.5 border transition-all cursor-pointer ${
                        active
                          ? 'gradient-pill text-white border-transparent'
                          : 'border-slate-200/70 dark:border-white/10 hover:bg-slate-100/70 dark:hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">{role.name}</span>
                        <span className="text-[10px] uppercase tracking-wider opacity-80">
                          {role.scope}
                        </span>
                      </div>
                      <p className={`mt-1 text-xs line-clamp-2 ${active ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'}`}>
                        {role.description || role.key}
                      </p>
                      <p className={`mt-1.5 text-[11px] font-semibold ${active ? 'text-white/90' : 'text-[#8B5CF6]'}`}>
                        {role.permissions?.length || 0} permissions granted
                      </p>
                    </button>
                  );
                })
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardHeader>
              <div>
                <CardTitle>
                  {selectedRole ? `${selectedRole.name} Permission Matrix` : 'Select a Role'}
                </CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Scope: <span className="font-semibold uppercase">{selectedRole?.scope}</span>
                </p>
              </div>
              {selectedRole && selectedRole.key !== 'super_admin' && (
                <PermissionGuard module={MODULES.PERMISSIONS} action={ACTIONS.ASSIGN}>
                  <Button size="sm" loading={savingPerms} onClick={savePermissions}>
                    <CheckSquare className="h-4 w-4" /> Save Matrix
                  </Button>
                </PermissionGuard>
              )}
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-semibold uppercase">Module</th>
                    {allActions.map((act) => (
                      <th key={act} className="px-2 py-2.5 text-center font-semibold uppercase">
                        {act}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/50 dark:divide-white/[0.06]">
                  {allModules.map((mod) => (
                    <tr key={mod} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-4 font-medium capitalize text-slate-800 dark:text-slate-200">
                        {mod.replace(/_/g, ' ')}
                      </td>
                      {allActions.map((act) => {
                        const perm = permLookup.get(`${mod}:${act}`);
                        const checked =
                          selectedRole?.key === 'super_admin' ||
                          (perm && selectedPermIds.includes(perm._id));
                        return (
                          <td key={act} className="px-2 py-2.5 text-center">
                            {perm ? (
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={selectedRole?.key === 'super_admin'}
                                onChange={() => togglePerm(perm._id)}
                                className="h-4 w-4 rounded accent-[#635BFF] cursor-pointer"
                              />
                            ) : (
                              <span className="text-slate-500">-</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <CommonFilterBar
            query={usersQuery}
            searchPlaceholder="Search users by name or email..."
            dateLabel="Created Date"
            totalCount={usersMeta?.total}
            itemLabel="users"
            sortOptions={[
              { value: 'createdAt', label: 'Created Date' },
              { value: 'name', label: 'Name' },
              { value: 'email', label: 'Email' },
              { value: 'roleKey', label: 'Role' },
              { value: 'lastLoginAt', label: 'Last Login' },
            ]}
            filters={[
              {
                key: 'roleKey',
                label: 'Roles',
                colSpan: 'lg:col-span-3',
                options: Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
              },
              {
                key: 'isActive',
                label: 'Status',
                colSpan: 'lg:col-span-3',
                options: [
                  { value: 'true', label: 'Active' },
                  { value: 'false', label: 'Inactive' },
                ],
              },
            ]}
          />
          <DataTable
            columns={userColumns}
            data={users}
            meta={usersMeta}
            onPageChange={usersQuery.setPage}
            sortBy={usersQuery.sortBy}
            sortOrder={usersQuery.sortOrder}
            onSort={usersQuery.onTableSort}
          />
        </div>
      )}

      {/* Create Role Dialog */}
      <FormDialog
        open={roleDialogOpen}
        onClose={() => setRoleDialogOpen(false)}
        title="Create Custom Role"
      >
        <form onSubmit={roleForm.handleSubmit(handleCreateRole)} className="space-y-4">
          <div>
            <Label required>Role Name</Label>
            <Input placeholder="e.g. Exam Controller" {...roleForm.register('name')} />
          </div>
          <div>
            <Label required>Role Key</Label>
            <Input placeholder="e.g. exam_controller" {...roleForm.register('key')} />
          </div>
          <div>
            <Label required>Data Access Scope</Label>
            <Select {...roleForm.register('scope')}>
              <option value="college">College Level</option>
              <option value="department">Department Level</option>
              <option value="assigned_class">Assigned Class Level</option>
              <option value="own">Own Records Only</option>
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Input placeholder="Role responsibilities..." {...roleForm.register('description')} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRoleDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Role</Button>
          </div>
        </form>
      </FormDialog>

      {/* Create User Dialog */}
      <FormDialog
        open={userDialogOpen}
        onClose={() => setUserDialogOpen(false)}
        title="Provision User Account"
      >
        <form onSubmit={userForm.handleSubmit(handleCreateUser)} className="space-y-4">
          <div>
            <Label required>Full Name</Label>
            <Input placeholder="Dr. Priya Nair" {...userForm.register('name')} />
            {userForm.formState.errors.name && (
              <p className="mt-1 text-xs text-rose-400">{userForm.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <Label required>Email</Label>
            <Input type="email" placeholder="priya@edunexus.edu" {...userForm.register('email')} />
            {userForm.formState.errors.email && (
              <p className="mt-1 text-xs text-rose-400">{userForm.formState.errors.email.message}</p>
            )}
          </div>
          <div>
            <Label required>Temporary Password</Label>
            <Input type="password" placeholder="Min 8 chars, upper + number" {...userForm.register('password')} />
            {userForm.formState.errors.password && (
              <p className="mt-1 text-xs text-rose-400">{userForm.formState.errors.password.message}</p>
            )}
          </div>
          <div>
            <Label required>Role</Label>
            <Select {...userForm.register('roleKey')}>
              {roles.map((r) => (
                <option key={r._id} value={r.key}>
                  {r.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setUserDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create User</Button>
          </div>
        </form>
      </FormDialog>
    </div>
  );
}
