const {
  url: SUPABASE_URL,
  key: SUPABASE_KEY
} = window.STRINOVA_SUPABASE_CONFIG;
const { createClient } = window.supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);
const ADMIN_EMAIL = "alexgimang384@gmail.com";
const defaultAvatar = "agents/superstring/p.u.s/Yvette_Profile.png";

const adminPageStatus = document.querySelector("#adminPageStatus");
const adminDashboardContent = document.querySelector("#adminDashboardContent");
const adminUserSearch = document.querySelector("#adminUserSearch");
const adminUserList = document.querySelector("#adminUserList");

let users = [];

function setStatus(message, isError = false) {
  adminPageStatus.textContent = message;
  adminPageStatus.classList.toggle("is-error", isError);
}

function createRoleBadge(tag, hasProfile) {
  const badge = document.createElement("span");
  if (!hasProfile) {
    badge.className = "admin-no-profile";
    badge.textContent = "No profile";
    return badge;
  }
  const safeTag = ["Visitor", "Uploader", "Owner"].includes(tag) ? tag : "Visitor";
  badge.className = `profile-tag profile-tag-${safeTag.toLowerCase()}`;
  badge.textContent = safeTag;
  return badge;
}

function createCustomTagList(tags) {
  const container = document.createElement("div");
  container.className = "profile-custom-tags";
  (Array.isArray(tags) ? tags : []).forEach(tag => {
    const badge = document.createElement("span");
    badge.className = "profile-custom-tag";
    badge.textContent = tag;
    container.append(badge);
  });
  return container;
}

function renderUsers() {
  const query = adminUserSearch.value.trim().toLowerCase();
  const matchingUsers = users.filter(user =>
    `${user.username} ${user.email} ${user.id}`.toLowerCase().includes(query)
  );
  const fragment = document.createDocumentFragment();

  matchingUsers.forEach(user => {
    const item = document.createElement("article");
    item.className = "admin-user-card";
    const avatar = document.createElement("img");
    avatar.className = "admin-user-avatar";
    avatar.src = user.avatar_url || defaultAvatar;
    avatar.alt = "";
    avatar.loading = "lazy";

    const details = document.createElement("div");
    details.className = "admin-user-details";
    const heading = document.createElement("div");
    heading.className = "admin-user-heading";
    const name = document.createElement("h2");
    name.textContent = user.username;
    heading.append(name, createRoleBadge(user.tag, user.has_profile));
    const email = document.createElement("span");
    email.className = "admin-user-email";
    email.textContent = user.email || "No email address";
    const userId = document.createElement("code");
    userId.className = "admin-user-id";
    userId.textContent = user.id;
    const lastSignIn = document.createElement("time");
    lastSignIn.className = "admin-user-last-sign-in";
    lastSignIn.dateTime = user.last_sign_in_at;
    lastSignIn.textContent =
      `Last sign-in: ${new Date(user.last_sign_in_at).toLocaleString()}`;
    details.append(heading, email, lastSignIn, userId, createCustomTagList(user.custom_tags));

    const form = document.createElement("form");
    form.className = "admin-tag-form";
    form.dataset.userId = user.id;
    const input = document.createElement("input");
    input.type = "text";
    input.name = "tag";
    input.maxLength = 24;
    input.required = true;
    input.placeholder = "Custom tag";
    input.setAttribute("aria-label", `Custom tag for ${user.username}`);
    const button = document.createElement("button");
    button.className = "btn btn-primary";
    button.type = "submit";
    button.textContent = "Add Tag";
    form.append(input, button);
    item.append(avatar, details, form);
    fragment.append(item);
  });

  adminUserList.replaceChildren(fragment);
  if (!matchingUsers.length) {
    const empty = document.createElement("p");
    empty.className = "profile-page-status";
    empty.textContent = query ? "No users match that search." : "No signed-in users found.";
    adminUserList.append(empty);
  }
}

async function loadUsers() {
  const { data, error } = await supabaseClient.rpc("admin_list_logged_in_users");
  if (error) {
    throw error;
  }
  users = data || [];
  renderUsers();
  setStatus(`${users.length} signed-in ${users.length === 1 ? "user" : "users"} loaded.`);
}

async function initializeAdminDashboard() {
  const { data, error } = await supabaseClient.auth.getSession();
  if (error) {
    throw error;
  }
  const user = data.session?.user;
  if (user?.email?.toLowerCase() !== ADMIN_EMAIL) {
    setStatus("Access denied. Sign in with the administrator account to continue.", true);
    return;
  }
  adminDashboardContent.classList.remove("hidden");
  await loadUsers();
}

adminUserSearch.addEventListener("input", renderUsers);
adminUserList.addEventListener("submit", async event => {
  const form = event.target.closest(".admin-tag-form");
  if (!form) {
    return;
  }
  event.preventDefault();
  const input = form.elements.tag;
  const tag = input.value.trim();
  if (!tag) {
    setStatus("Enter a non-empty custom tag.", true);
    return;
  }
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    const { error } = await supabaseClient.rpc("admin_add_profile_tag", {
      target_user_id: form.dataset.userId,
      tag_to_add: tag
    });
    if (error) {
      throw error;
    }
    await loadUsers();
    setStatus(`Added "${tag}" to the profile.`);
  } catch (error) {
    console.error("Add custom profile tag error:", error);
    setStatus(`Could not add tag: ${error.message}`, true);
  } finally {
    button.disabled = false;
  }
});

initializeAdminDashboard().catch(error => {
  console.error("Initialize admin dashboard error:", error);
  setStatus(`Could not load the admin dashboard: ${error.message}`, true);
});
