interface ProfileContentProps {
  name: string | null;
  email: string | null;
  groups: string[];
}

export function ProfileContent({ name, email, groups }: ProfileContentProps) {
  return (
    <div className="space-y-6">
      {/* User Information Section */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          User Information
        </h2>
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm font-medium text-gray-500">Name</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {name || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-sm font-medium text-gray-500">Email</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {email || "Not provided"}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Groups Membership Section */}
      <section>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Groups</h2>
        <div className="rounded-lg border border-gray-200 bg-white p-6">
          {groups.length > 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-600">
                You are a member of {groups.length} group
                {groups.length !== 1 ? "s" : ""}:
              </p>
              <ul className="space-y-2">
                {groups.map((group, index) => (
                  <li
                    key={index}
                    className="flex items-center rounded-md bg-gray-50 px-4 py-2.5 text-sm font-medium text-gray-900"
                  >
                    <span className="mr-2 text-gray-400">•</span>
                    {group}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-gray-600">
              You are not currently a member of any groups.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
