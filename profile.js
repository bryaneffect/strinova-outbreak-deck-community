const {
  url: SUPABASE_URL,
  key: SUPABASE_KEY
} = window.STRINOVA_SUPABASE_CONFIG;
const { createClient } = window.supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);

const ADMIN_EMAIL = "alexgimang384@gmail.com";
const defaultAvatar = "agents/superstring/p.u.s/Yvette_Profile.png";
const defaultBanner = "assets/images/yvette summer.png";
const avatarBucket = "profile-avatars";
const bannerBucket = "profile-banners";
const maxImageBytes = 10 * 1024 * 1024;
const profileFields =
  "id, username, bio, avatar_url, avatar_position_x, avatar_position_y, tag, custom_tags, banner_url";
const cardMaps = [
  { value: "abyssal_frontier", name: "Abyssal Frontier" },
  { value: "crimson_wasteland", name: "Crimson Wasteland" },
  { value: "euler_night_harbor", name: "Euler Night Harbor" },
  { value: "ghannak", name: "Ghannak" },
  { value: "loch_district", name: "Loch District" },
  { value: "polar_research_institute", name: "Polar Research Institute" },
  { value: "all_map", name: "All Map", image: "maps/all_map.png" }
];

const profileName = document.querySelector("#profileName");
const profileTag = document.querySelector("#profileTag");
const profileCustomTags = document.querySelector("#profileCustomTags");
const profileBio = document.querySelector("#profileBio");
const profileAvatar = document.querySelector("#profileAvatar");
const profileBanner = document.querySelector("#profileBanner");
const profilePageStatus = document.querySelector("#profilePageStatus");
const editProfileButton = document.querySelector("#editProfileButton");
const editBannerButton = document.querySelector("#editBannerButton");
const adminDashboardLink = document.querySelector("#adminDashboardLink");
const profileEditor = document.querySelector("#profileEditor");
const profileEditForm = document.querySelector("#profileEditForm");
const profileEditUsername = document.querySelector("#profileEditUsername");
const profileEditBio = document.querySelector("#profileEditBio");
const agentAvatarGroups = document.querySelector("#agentAvatarGroups");
const customAvatarFile = document.querySelector("#customAvatarFile");
const customBannerFile = document.querySelector("#customBannerFile");
const uploadAvatarButton = document.querySelector("#uploadAvatarButton");
const uploadBannerButton = document.querySelector("#uploadBannerButton");
const avatarUploadHint = document.querySelector("#avatarUploadHint");
const bannerUploadHint = document.querySelector("#bannerUploadHint");
const saveProfileButton = document.querySelector("#saveProfileButton");
const cancelProfileEditButton = document.querySelector("#cancelProfileEditButton");
const profileEditResult = document.querySelector("#profileEditResult");
const profileDeckCount = document.querySelector("#profileDeckCount");
const profileDeckList = document.querySelector("#profileDeckList");
const profileDeckStatus = document.querySelector("#profileDeckStatus");
const imageCropperOverlay = document.querySelector("#imageCropperOverlay");
const cropperTitle = document.querySelector("#cropperTitle");
const cropperFrame = document.querySelector("#cropperFrame");
const cropperImage = document.querySelector("#cropperImage");
const cropperZoom = document.querySelector("#cropperZoom");
const cropperResult = document.querySelector("#cropperResult");
const rotateCropperButton = document.querySelector("#rotateCropperButton");
const confirmCropperButton = document.querySelector("#confirmCropperButton");
const cancelCropperButton = document.querySelector("#cancelCropperButton");
const closeCropperButton = document.querySelector("#closeCropperButton");

let currentUser = null;
let profile = null;
let viewedUserId = null;
let selectedAgentAvatar = defaultAvatar;
let pendingAvatarBlob = null;
let pendingBannerBlob = null;
let localAvatarPreviewUrl = null;
let localBannerPreviewUrl = null;
let cropSession = null;

function showPageStatus(message, isError = false) {
  profilePageStatus.textContent = message;
  profilePageStatus.classList.toggle("is-error", isError);
}

function showEditResult(message, isError = false) {
  profileEditResult.textContent = message;
  profileEditResult.classList.toggle("is-error", isError);
  profileEditResult.classList.remove("hidden");
}

function clearEditResult() {
  profileEditResult.textContent = "";
  profileEditResult.classList.add("hidden");
  profileEditResult.classList.remove("is-error");
}

function profileTagClass(tag) {
  return ["Visitor", "Uploader", "Owner"].includes(tag)
    ? tag.toLowerCase()
    : "visitor";
}

function renderCustomTags(container, tags) {
  container.replaceChildren();
  if (!Array.isArray(tags)) {
    return;
  }
  tags.filter(tag => typeof tag === "string" && tag.trim()).forEach(tag => {
    const badge = document.createElement("span");
    badge.className = "profile-custom-tag";
    badge.textContent = tag;
    container.append(badge);
  });
}

function applyProfile(profileData) {
  profile = profileData;
  profileName.textContent = profile.username;
  profileTag.textContent = profile.tag || "Visitor";
  profileTag.className = `profile-tag profile-tag-${profileTagClass(profile.tag)}`;
  renderCustomTags(profileCustomTags, profile.custom_tags);
  profileBio.textContent = profile.bio || "No bio yet.";
  profileAvatar.src = profile.avatar_url || defaultAvatar;
  profileAvatar.style.objectPosition =
    `${profile.avatar_position_x ?? 50}% ${profile.avatar_position_y ?? 50}%`;
  profileBanner.src = profile.banner_url || defaultBanner;
  document.title = `${profile.username} | Strinova Outbreak Decks`;

  const isOwner = currentUser?.id === viewedUserId;
  const isAdmin = currentUser?.email?.toLowerCase() === ADMIN_EMAIL;
  editProfileButton.classList.toggle("hidden", !isOwner);
  editBannerButton.classList.toggle("hidden", !isOwner);
  adminDashboardLink?.classList.toggle("hidden", !isAdmin);
  if (isOwner) {
    profileEditUsername.value = profile.username;
    profileEditBio.value = profile.bio || "";
  }
}

function agentGroup(agent) {
  return agent.image.split("/")[2];
}

function agentTagClass(agent) {
  const group = agent.type === "Crystalline" ? "Crystalline" : agentGroup(agent);
  return `agent-group-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function agentGroupLabel(group) {
  if (group === "p.u.s") {
    return "P.U.S.";
  }
  if (group === "the scissors") {
    return "The Scissors";
  }
  return "Urbino";
}

function renderAgentAvatarGroups() {
  const groups = new Map();
  (window.OUTBREAK_AGENTS || [])
    .filter(agent => agent.type === "Superstring")
    .forEach(agent => {
      const group = agentGroup(agent);
      if (!groups.has(group)) {
        groups.set(group, []);
      }
      groups.get(group).push(agent);
    });

  const fragment = document.createDocumentFragment();
  ["p.u.s", "the scissors", "urbino"].forEach(group => {
    const agents = groups.get(group);
    if (!agents?.length) {
      return;
    }

    const section = document.createElement("section");
    section.className = "profile-agent-group";
    const heading = document.createElement("h3");
    heading.textContent = agentGroupLabel(group);
    const grid = document.createElement("div");
    grid.className = "profile-agent-grid";

    agents.forEach(agent => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "profile-agent-option";
      button.dataset.avatar = agent.image;
      button.setAttribute("aria-label", agent.name.replaceAll("_", " "));
      button.setAttribute("aria-pressed", String(selectedAgentAvatar === agent.image));
      button.classList.toggle("selected", selectedAgentAvatar === agent.image);

      const image = document.createElement("img");
      image.src = agent.image;
      image.alt = "";
      image.loading = "lazy";
      const name = document.createElement("span");
      name.textContent = agent.name.replaceAll("_", " ");
      button.append(image, name);
      grid.append(button);
    });

    section.append(heading, grid);
    fragment.append(section);
  });
  agentAvatarGroups.replaceChildren(fragment);
}

function releaseLocalPreview(type) {
  if (type === "avatar" && localAvatarPreviewUrl) {
    URL.revokeObjectURL(localAvatarPreviewUrl);
    localAvatarPreviewUrl = null;
  }
  if (type === "banner" && localBannerPreviewUrl) {
    URL.revokeObjectURL(localBannerPreviewUrl);
    localBannerPreviewUrl = null;
  }
}

function clearPendingImages() {
  releaseLocalPreview("avatar");
  releaseLocalPreview("banner");
  pendingAvatarBlob = null;
  pendingBannerBlob = null;
}

function startEditing() {
  if (!profile || currentUser?.id !== viewedUserId) {
    return;
  }
  clearPendingImages();
  clearEditResult();
  selectedAgentAvatar = profile.avatar_url || defaultAvatar;
  customAvatarFile.value = "";
  customBannerFile.value = "";
  avatarUploadHint.textContent = "Choose a PNG, JPG, or WebP image up to 10 MB.";
  bannerUploadHint.textContent = "Banner output is cropped to 750 × 250 pixels.";
  renderAgentAvatarGroups();
  profileEditor.classList.remove("hidden");
  profileEditor.scrollIntoView({ behavior: "smooth", block: "start" });
}

function cancelEditing() {
  closeCropper();
  profileEditor.classList.add("hidden");
  customAvatarFile.value = "";
  customBannerFile.value = "";
  clearPendingImages();
  if (profile) {
    applyProfile(profile);
  }
}

function showCropperResult(message, isError = false) {
  cropperResult.textContent = message;
  cropperResult.classList.toggle("is-error", isError);
  cropperResult.classList.remove("hidden");
}

function getCropLayout(type) {
  if (type === "avatar") {
    return { width: 208, height: 208, outputWidth: 320, outputHeight: 320 };
  }
  const width = Math.min(360, Math.max(180, window.innerWidth - 80));
  return { width, height: width / 3, outputWidth: 750, outputHeight: 250 };
}

function getCropScale(session) {
  const { width, height } = session.layout;
  const rotated = session.rotation % 180 === 0
    ? { width: session.image.naturalWidth, height: session.image.naturalHeight }
    : { width: session.image.naturalHeight, height: session.image.naturalWidth };
  return Math.max(width / rotated.width, height / rotated.height);
}

function updateCropperPreview() {
  if (!cropSession) {
    return;
  }
  const { layout, image, zoom, rotation, offset } = cropSession;
  const baseScale = getCropScale(cropSession);
  const rotatedWidth = (rotation % 180 === 0 ? image.naturalWidth : image.naturalHeight) *
    baseScale * zoom;
  const rotatedHeight = (rotation % 180 === 0 ? image.naturalHeight : image.naturalWidth) *
    baseScale * zoom;
  const maxOffsetX = Math.max(0, (rotatedWidth - layout.width) / 2);
  const maxOffsetY = Math.max(0, (rotatedHeight - layout.height) / 2);
  cropSession.offset.x = Math.min(maxOffsetX, Math.max(-maxOffsetX, offset.x));
  cropSession.offset.y = Math.min(maxOffsetY, Math.max(-maxOffsetY, offset.y));
  cropperFrame.style.width = `${layout.width}px`;
  cropperFrame.style.height = `${layout.height}px`;
  cropperFrame.classList.toggle("cropper-avatar-frame", cropSession.type === "avatar");
  cropperFrame.classList.toggle("cropper-banner-frame", cropSession.type === "banner");
  cropperImage.style.width = `${image.naturalWidth * baseScale * zoom}px`;
  cropperImage.style.height = `${image.naturalHeight * baseScale * zoom}px`;
  cropperImage.style.transform =
    `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg)`;
}

function openCropper(file, type) {
  if (!file) {
    return;
  }
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > maxImageBytes) {
    if (type === "avatar") {
      customAvatarFile.value = "";
    } else {
      customBannerFile.value = "";
    }
    showEditResult("Choose a PNG, JPG, or WebP image up to 10 MB.", true);
    return;
  }

  const sourceUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => {
    cropSession = {
      type,
      sourceUrl,
      image,
      layout: getCropLayout(type),
      zoom: 1,
      rotation: 0,
      offset: { x: 0, y: 0 },
      drag: null
    };
    cropperTitle.textContent = type === "avatar" ? "Crop Profile Photo" : "Crop Profile Banner";
    cropperZoom.value = "1";
    cropperResult.classList.add("hidden");
    cropperFrame.classList.toggle("cropper-avatar-frame", type === "avatar");
    cropperFrame.classList.toggle("cropper-banner-frame", type === "banner");
    cropperImage.src = sourceUrl;
    imageCropperOverlay.classList.remove("hidden");
    updateCropperPreview();
    confirmCropperButton.focus();
  };
  image.onerror = () => {
    URL.revokeObjectURL(sourceUrl);
    if (type === "avatar") {
      customAvatarFile.value = "";
    } else {
      customBannerFile.value = "";
    }
    showEditResult("The selected image could not be opened.", true);
  };
  image.src = sourceUrl;
}

function closeCropper() {
  if (cropSession) {
    URL.revokeObjectURL(cropSession.sourceUrl);
    cropSession = null;
  }
  cropperImage.removeAttribute("src");
  imageCropperOverlay.classList.add("hidden");
  customAvatarFile.value = "";
  customBannerFile.value = "";
}

function renderCropToBlob(session) {
  const { layout, image, offset, rotation, zoom } = session;
  const canvas = document.createElement("canvas");
  canvas.width = layout.outputWidth;
  canvas.height = layout.outputHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    return Promise.reject(new Error("Your browser could not create the image crop."));
  }

  const outputScale = layout.outputWidth / layout.width;
  context.save();
  if (session.type === "avatar") {
    context.beginPath();
    context.arc(canvas.width / 2, canvas.height / 2, canvas.width / 2, 0, Math.PI * 2);
    context.clip();
  }
  context.translate(canvas.width / 2, canvas.height / 2);
  context.translate(offset.x * outputScale, offset.y * outputScale);
  context.rotate((rotation * Math.PI) / 180);
  context.scale(getCropScale(session) * zoom * outputScale, getCropScale(session) * zoom * outputScale);
  context.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  context.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("The cropped image could not be encoded."));
      }
    }, "image/png");
  });
}

async function confirmCrop() {
  if (!cropSession) {
    return;
  }
  confirmCropperButton.disabled = true;
  try {
    const blob = await renderCropToBlob(cropSession);
    const type = cropSession.type;
    if (type === "avatar") {
      releaseLocalPreview("avatar");
      pendingAvatarBlob = blob;
      localAvatarPreviewUrl = URL.createObjectURL(blob);
      profileAvatar.src = localAvatarPreviewUrl;
      profileAvatar.style.objectPosition = "50% 50%";
      selectedAgentAvatar = null;
      renderAgentAvatarGroups();
      avatarUploadHint.textContent = "Cropped photo ready to save.";
    } else {
      releaseLocalPreview("banner");
      pendingBannerBlob = blob;
      localBannerPreviewUrl = URL.createObjectURL(blob);
      profileBanner.src = localBannerPreviewUrl;
      bannerUploadHint.textContent = "Cropped 750 × 250 banner ready to save.";
    }
    clearEditResult();
    closeCropper();
  } catch (error) {
    console.error("Crop image error:", error);
    showCropperResult(`Could not crop image: ${error.message}`, true);
  } finally {
    confirmCropperButton.disabled = false;
  }
}

function getOwnedStoragePath(url, bucket, userId) {
  const prefix = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${userId}/`;
  return url?.startsWith(prefix) ? `${userId}/${url.slice(prefix.length)}` : null;
}

async function uploadImage(blob, bucket, userId) {
  const path = `${userId}/${crypto.randomUUID()}.png`;
  const { error } = await supabaseClient.storage.from(bucket).upload(path, blob, {
    cacheControl: "3600",
    contentType: "image/png",
    upsert: false
  });
  if (error) {
    throw error;
  }
  return {
    path,
    url: supabaseClient.storage.from(bucket).getPublicUrl(path).data.publicUrl
  };
}

async function loadProfile() {
  showPageStatus("Loading profile…");
  const { data: sessionData, error: sessionError } =
    await supabaseClient.auth.getSession();
  if (sessionError) {
    throw sessionError;
  }
  currentUser = sessionData.session?.user || null;

  const requestedUserId = new URLSearchParams(window.location.search).get("id");
  viewedUserId = requestedUserId || currentUser?.id || null;
  if (!viewedUserId) {
    throw new Error("Profile not found. Sign in from the home page to view your profile.");
  }

  let { data, error } = await supabaseClient
    .from("profiles")
    .select(profileFields)
    .eq("id", viewedUserId)
    .maybeSingle();
  if (error) {
    throw error;
  }

  if (!data && currentUser?.id === viewedUserId) {
    const defaultUsername =
      currentUser.user_metadata?.username ||
      currentUser.email?.split("@")[0] ||
      "Player";
    const created = await supabaseClient
      .from("profiles")
      .insert({
        id: viewedUserId,
        username: defaultUsername.slice(0, 30),
        bio: "",
        avatar_url: defaultAvatar
      })
      .select(profileFields)
      .single();
    if (created.error?.code === "23505") {
      const existing = await supabaseClient
        .from("profiles")
        .select(profileFields)
        .eq("id", viewedUserId)
        .single();
      data = existing.data;
      error = existing.error;
    } else {
      data = created.data;
      error = created.error;
    }
    if (error) {
      throw error;
    }
  }

  if (!data) {
    throw new Error("This profile does not exist.");
  }

  applyProfile(data);
  showPageStatus("");
  await loadUploadedDecks();
}

function appendDeckContents(deck, details) {
  const sections = [
    { title: "Cards", className: "deck-details-cards", items: [] },
    { title: "Maps", className: "deck-details-maps", items: [] },
    { title: "Characters", className: "deck-details-agents", items: [] }
  ];

  const savedCardNames = new Set(Array.isArray(deck.card_names) ? deck.card_names : []);
  const catalog = window.DECK_CARD_CATALOG?.[deck.type] || [];
  const orderedCardNames = [
    ...catalog.filter(name => savedCardNames.delete(name)),
    ...savedCardNames
  ];
  orderedCardNames.forEach(name => {
    const figure = document.createElement("figure");
    figure.className = "deck-details-card";
    const rarity = window.DECK_CARD_RARITY?.[deck.type]?.[name];
    if (rarity) {
      figure.classList.add(`rarity-${rarity}`);
    }
    const artwork = document.createElement("div");
    artwork.className = "card-artwork";
    const image = document.createElement("img");
    image.src = `cards/${deck.type.toLowerCase()}/${encodeURIComponent(name)}.png`;
    image.alt = name;
    image.loading = "lazy";
    const caption = document.createElement("figcaption");
    caption.className = "card-title";
    caption.textContent = name.replaceAll("_", " ");
    const rarityPanel = document.createElement("div");
    rarityPanel.className = "card-rarity-panel";
    rarityPanel.textContent = rarity ? rarity.toUpperCase() : "";
    artwork.append(image);
    figure.append(artwork, caption, rarityPanel);
    sections[0].items.push(figure);
  });

  const mapNames = new Set(Array.isArray(deck.map_names) ? deck.map_names : []);
  cardMaps.filter(map => mapNames.has(map.value)).forEach(map => {
    const figure = document.createElement("figure");
    figure.className = `deck-details-map${map.value === "all_map" ? " is-all-map" : ""}`;
    const image = document.createElement("img");
    image.src = map.image || `maps/${map.value}.png`;
    image.alt = map.name;
    image.loading = "lazy";
    const caption = document.createElement("figcaption");
    caption.textContent = map.name;
    figure.append(image, caption);
    sections[1].items.push(figure);
  });

  const characterNames = new Set(Array.isArray(deck.character_names) ? deck.character_names : []);
  (window.OUTBREAK_AGENTS || [])
    .filter(agent => agent.type === deck.type && characterNames.has(agent.name))
    .forEach(agent => {
      const figure = document.createElement("figure");
      figure.className = `agent-option deck-details-agent ${agentTagClass(agent)}`;
      const image = document.createElement("img");
      image.src = agent.image;
      image.alt = "";
      image.loading = "lazy";
      const caption = document.createElement("span");
      caption.textContent = agent.name.replaceAll("_", " ");
      const faction = document.createElement("span");
      faction.className = "agent-faction-panel";
      faction.textContent = agent.type === "Crystalline" ? "Crystalline" : agentGroupLabel(agentGroup(agent));
      figure.append(image, caption, faction);
      sections[2].items.push(figure);
    });

  sections.forEach(section => {
    const wrapper = document.createElement("section");
    wrapper.className = section.title === "Cards"
      ? "deck-details-card-section"
      : section.title === "Maps"
        ? "deck-details-map-section"
        : "deck-details-agent-section";
    const title = document.createElement("h4");
    title.textContent = section.title;
    const list = document.createElement("div");
    list.className = section.className;
    if (section.items.length) {
      list.append(...section.items);
    } else {
      const empty = document.createElement("p");
      empty.className = "deck-details-empty";
      empty.textContent = `No ${section.title.toLowerCase()} selected.`;
      list.append(empty);
    }
    wrapper.append(title, list);
    details.append(wrapper);
  });
}

function createDeckProfilePreview() {
  const anchor = document.createElement("div");
  anchor.className = "deck-profile-anchor";
  const link = document.createElement("a");
  link.className = "deck-profile-link";
  link.href = `profile.html?id=${encodeURIComponent(viewedUserId)}`;
  link.setAttribute("aria-label", `View ${profile.username}'s profile`);
  const icon = document.createElement("img");
  icon.className = "deck-profile-icon";
  icon.src = profile.avatar_url || defaultAvatar;
  icon.alt = "";
  icon.style.objectPosition =
    `${profile.avatar_position_x ?? 50}% ${profile.avatar_position_y ?? 50}%`;
  link.append(icon);

  const preview = document.createElement("div");
  preview.className = "deck-profile-preview";
  const banner = document.createElement("img");
  banner.className = "deck-profile-banner";
  banner.src = profile.banner_url || defaultBanner;
  banner.alt = "";
  const body = document.createElement("div");
  body.className = "deck-profile-preview-content";
  const avatar = document.createElement("img");
  avatar.className = "deck-profile-preview-avatar";
  avatar.src = profile.avatar_url || defaultAvatar;
  avatar.alt = "";
  avatar.style.objectPosition =
    `${profile.avatar_position_x ?? 50}% ${profile.avatar_position_y ?? 50}%`;
  const info = document.createElement("div");
  const name = document.createElement("strong");
  name.className = "deck-profile-preview-name";
  name.textContent = profile.username;
  const badge = document.createElement("span");
  badge.className = `profile-tag profile-tag-${profileTagClass(profile.tag)}`;
  badge.textContent = profile.tag || "Visitor";
  const tags = document.createElement("span");
  tags.className = "profile-custom-tags";
  renderCustomTags(tags, profile.custom_tags);
  info.append(name, badge, tags);
  body.append(avatar, info);
  preview.append(banner, body);
  anchor.append(link, preview);
  return anchor;
}

function renderDeckCard(deck) {
  const article = document.createElement("article");
  article.className = `deck-card ${deck.type.toLowerCase()}`;
  article.dataset.deckId = deck.id;

  const top = document.createElement("div");
  top.className = "card-top";
  const recordId = document.createElement("span");
  recordId.className = "record-id";
  recordId.textContent = deck.id ? `#${deck.id}` : "";
  const type = document.createElement("span");
  type.className = `type-badge ${deck.type.toLowerCase()}`;
  type.textContent = deck.type;
  top.append(recordId, type);

  const title = document.createElement("h3");
  title.className = "deck-name";
  title.textContent = deck.name;
  const category = document.createElement("div");
  category.className = "meta-line";
  category.append("[TAG: ");
  const categoryText = document.createElement("span");
  categoryText.className = "category";
  categoryText.textContent = deck.category || "Uncategorized";
  category.append(categoryText, "]");
  const description = document.createElement("p");
  description.className = "description";
  description.textContent = deck.description || "";

  const selectedMaps = new Set(Array.isArray(deck.map_names) ? deck.map_names : []);
  const tags = document.createElement("div");
  tags.className = "deck-tags";
  const mapTags = document.createElement("div");
  mapTags.className = "deck-map-tags";
  cardMaps.filter(map => selectedMaps.has(map.value)).forEach(map => {
    const tag = document.createElement("span");
    tag.className = "deck-tag deck-map-tag";
    tag.textContent = map.name;
    mapTags.append(tag);
  });

  const selectedCharacters = new Set(
    Array.isArray(deck.character_names) ? deck.character_names : []
  );
  const characterTags = document.createElement("div");
  characterTags.className = "deck-character-tags";
  (window.OUTBREAK_AGENTS || [])
    .filter(agent => agent.type === deck.type && selectedCharacters.has(agent.name))
    .forEach(agent => {
      const tag = document.createElement("span");
      tag.className = `deck-tag deck-character-tag ${agentTagClass(agent)}`;
      tag.textContent = agent.name.replaceAll("_", " ");
      characterTags.append(tag);
    });
  tags.append(mapTags, characterTags);
  tags.classList.toggle("hidden", !mapTags.childElementCount && !characterTags.childElementCount);

  const actions = document.createElement("div");
  actions.className = "card-bottom";
  const detailsButton = document.createElement("button");
  detailsButton.type = "button";
  detailsButton.className = "view-deck-btn";
  detailsButton.textContent = "View Deck Contents";
  detailsButton.setAttribute("aria-expanded", "false");
  const codeButton = document.createElement("button");
  codeButton.type = "button";
  codeButton.className = "copy-btn";
  codeButton.textContent = "Copy Code";
  codeButton.disabled = !deck.code;
  codeButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(deck.code);
      codeButton.textContent = "Copied!";
      window.setTimeout(() => { codeButton.textContent = "Copy Code"; }, 1600);
    } catch (error) {
      console.error("Copy deck code error:", error);
      codeButton.textContent = "Copy failed";
      window.setTimeout(() => { codeButton.textContent = "Copy Code"; }, 2000);
    }
  });
  const profileAnchor = createDeckProfilePreview();
  actions.append(profileAnchor, codeButton);

  const code = document.createElement("p");
  code.className = "code-preview";
  const codeLabel = document.createElement("span");
  codeLabel.textContent = "Deck Code: ";
  const codeText = document.createElement("code");
  codeText.textContent = deck.code || "";
  code.append(codeLabel, codeText);
  const details = document.createElement("div");
  details.className = "profile-deck-details hidden";
  appendDeckContents(deck, details);
  detailsButton.textContent = "View Deck Contents";
  detailsButton.addEventListener("click", () => {
    const expanded = detailsButton.getAttribute("aria-expanded") === "true";
    detailsButton.setAttribute("aria-expanded", String(!expanded));
    detailsButton.textContent = expanded ? "View Deck Contents" : "Hide Deck Contents";
    details.classList.toggle("hidden", expanded);
  });

  article.append(top, title, category, tags, description, detailsButton, code, actions, details);
  return article;
}

async function loadUploadedDecks() {
  profileDeckStatus.textContent = "Loading decks…";
  const { data, error } = await supabaseClient
    .from("decks")
    .select("id, name, author, type, category, description, code, card_names, map_names, character_names, created_at, user_id")
    .eq("user_id", viewedUserId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Load profile decks error:", error);
    profileDeckStatus.textContent = `Failed to load decks: ${error.message}`;
    return;
  }

  profileDeckCount.textContent = `${data.length} ${data.length === 1 ? "deck" : "decks"}`;
  if (!data.length) {
    profileDeckList.replaceChildren();
    profileDeckStatus.textContent = "No decks uploaded yet.";
    return;
  }
  profileDeckList.replaceChildren(...data.map(renderDeckCard));
  profileDeckStatus.textContent = "";
}

async function saveProfile(event) {
  event.preventDefault();
  if (!currentUser || currentUser.id !== viewedUserId) {
    showEditResult("You can only edit your own profile.", true);
    return;
  }

  const username = profileEditUsername.value.trim();
  if (!username) {
    showEditResult("Username cannot be empty.", true);
    return;
  }

  saveProfileButton.disabled = true;
  clearEditResult();
  const uploaded = [];
  const previousAvatarUrl = profile.avatar_url;
  const previousBannerUrl = profile.banner_url;
  const previousAvatarPath = getOwnedStoragePath(previousAvatarUrl, avatarBucket, currentUser.id);
  const previousBannerPath = getOwnedStoragePath(previousBannerUrl, bannerBucket, currentUser.id);
  try {
    let avatarUrl = selectedAgentAvatar || profile.avatar_url || defaultAvatar;
    let bannerUrl = profile.banner_url || defaultBanner;
    if (pendingAvatarBlob) {
      const result = await uploadImage(pendingAvatarBlob, avatarBucket, currentUser.id);
      uploaded.push({ bucket: avatarBucket, path: result.path });
      avatarUrl = result.url;
    }
    if (pendingBannerBlob) {
      const result = await uploadImage(pendingBannerBlob, bannerBucket, currentUser.id);
      uploaded.push({ bucket: bannerBucket, path: result.path });
      bannerUrl = result.url;
    }

    const { data, error } = await supabaseClient
      .from("profiles")
      .upsert({
        id: currentUser.id,
        username,
        bio: profileEditBio.value.trim(),
        avatar_url: avatarUrl,
        banner_url: bannerUrl,
        avatar_position_x: 50,
        avatar_position_y: 50
      }, { onConflict: "id" })
      .select(profileFields)
      .single();
    if (error) {
      throw error;
    }

    profileEditor.classList.add("hidden");
    customAvatarFile.value = "";
    customBannerFile.value = "";
    clearPendingImages();
    applyProfile(data);

    const replacements = [
      { bucket: avatarBucket, path: previousAvatarPath, changed: data.avatar_url !== previousAvatarUrl },
      { bucket: bannerBucket, path: previousBannerPath, changed: data.banner_url !== previousBannerUrl }
    ];
    for (const item of replacements) {
      if (item.path && item.changed) {
        const { error: removeError } = await supabaseClient.storage
          .from(item.bucket)
          .remove([item.path]);
        if (removeError) {
          console.error("Failed to remove replaced profile image:", removeError);
        }
      }
    }
    showPageStatus("Profile saved.");
  } catch (error) {
    for (const item of uploaded) {
      const { error: cleanupError } = await supabaseClient.storage
        .from(item.bucket)
        .remove([item.path]);
      if (cleanupError) {
        console.error("Failed to clean up uploaded profile image:", cleanupError);
      }
    }
    console.error("Save profile error:", error);
    showEditResult(`Failed to save profile: ${error.message}`, true);
  } finally {
    saveProfileButton.disabled = false;
  }
}

editProfileButton.addEventListener("click", startEditing);
editBannerButton.addEventListener("click", () => {
  startEditing();
  customBannerFile.click();
});
cancelProfileEditButton.addEventListener("click", cancelEditing);
profileEditForm.addEventListener("submit", saveProfile);
uploadAvatarButton.addEventListener("click", () => customAvatarFile.click());
uploadBannerButton.addEventListener("click", () => customBannerFile.click());

agentAvatarGroups.addEventListener("click", event => {
  const button = event.target.closest("[data-avatar]");
  if (!button) {
    return;
  }
  releaseLocalPreview("avatar");
  pendingAvatarBlob = null;
  selectedAgentAvatar = button.dataset.avatar;
  profileAvatar.src = selectedAgentAvatar;
  profileAvatar.style.objectPosition = "50% 50%";
  clearEditResult();
  avatarUploadHint.textContent = "Choose a PNG, JPG, or WebP image up to 10 MB.";
  renderAgentAvatarGroups();
});

customAvatarFile.addEventListener("change", () => {
  openCropper(customAvatarFile.files[0], "avatar");
});
customBannerFile.addEventListener("change", () => {
  openCropper(customBannerFile.files[0], "banner");
});

cropperZoom.addEventListener("input", () => {
  if (cropSession) {
    cropSession.zoom = Number(cropperZoom.value);
    updateCropperPreview();
  }
});
rotateCropperButton.addEventListener("click", () => {
  if (cropSession) {
    cropSession.rotation = (cropSession.rotation + 90) % 360;
    updateCropperPreview();
  }
});
confirmCropperButton.addEventListener("click", confirmCrop);
cancelCropperButton.addEventListener("click", closeCropper);
closeCropperButton.addEventListener("click", closeCropper);
imageCropperOverlay.addEventListener("click", event => {
  if (event.target === imageCropperOverlay) {
    closeCropper();
  }
});
cropperFrame.addEventListener("pointerdown", event => {
  if (!cropSession) {
    return;
  }
  event.preventDefault();
  cropSession.drag = {
    x: event.clientX,
    y: event.clientY,
    offsetX: cropSession.offset.x,
    offsetY: cropSession.offset.y
  };
  cropperFrame.setPointerCapture(event.pointerId);
});
cropperFrame.addEventListener("pointermove", event => {
  if (!cropSession?.drag) {
    return;
  }
  cropSession.offset.x = cropSession.drag.offsetX + event.clientX - cropSession.drag.x;
  cropSession.offset.y = cropSession.drag.offsetY + event.clientY - cropSession.drag.y;
  updateCropperPreview();
});
["pointerup", "pointercancel", "lostpointercapture"].forEach(name => {
  cropperFrame.addEventListener(name, () => {
    if (cropSession) {
      cropSession.drag = null;
    }
  });
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !imageCropperOverlay.classList.contains("hidden")) {
    closeCropper();
  }
});

loadProfile().catch(error => {
  console.error("Load profile error:", error);
  showPageStatus(error.message, true);
});
