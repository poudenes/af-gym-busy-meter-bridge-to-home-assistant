"""Anytime Fitness drukte: live bezetting van AF-clubs in Home Assistant."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import AFClient
from .const import CONF_ACCESS_TOKEN, CONF_EXPIRES_AT, CONF_REFRESH_TOKEN, DOMAIN
from .coordinator import AFConfigEntry, AFCoordinator

PLATFORMS: list[Platform] = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

CARD_URL = f"/{DOMAIN}/af-drukte-card.js"
CARD_PATH = Path(__file__).parent / "frontend" / "af-drukte-card.js"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Serveer de dashboard-card en laad hem automatisch in de frontend."""
    integration = await async_get_integration(hass, DOMAIN)
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL, str(CARD_PATH), cache_headers=False)]
    )
    # Versie in de URL, zodat de browser na een update de nieuwe card laadt.
    add_extra_js_url(hass, f"{CARD_URL}?v={integration.version}")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: AFConfigEntry) -> bool:
    """Zet de integratie op vanuit een config entry."""

    @callback
    def save_tokens(tokens: dict[str, Any]) -> None:
        """Bewaar ververste tokens zodat een herstart geen nieuwe login vraagt."""
        hass.config_entries.async_update_entry(entry, data={**entry.data, **tokens})

    client = AFClient(
        async_get_clientsession(hass),
        {
            "access_token": entry.data.get(CONF_ACCESS_TOKEN),
            "refresh_token": entry.data.get(CONF_REFRESH_TOKEN),
            "expires_at": entry.data.get(CONF_EXPIRES_AT, 0),
        },
        save_tokens,
    )
    coordinator = AFCoordinator(hass, entry, client)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator

    # Opties wijzigen herlaadt de entry via OptionsFlowWithReload; geen update
    # listener, want die zou ook bij elk ververst token herladen.
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: AFConfigEntry) -> bool:
    """Ontlaad een config entry."""
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
