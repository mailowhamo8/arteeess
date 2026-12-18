# Rebuilds data/world.js from Natural Earth GeoJSON (PowerShell 7+).
# Usage: pwsh tools/build-data.ps1 -Src <folder containing the four .geojson files>
#   ne_50m_admin_0_countries.geojson, ne_10m_admin_1_states_provinces.geojson, ne_10m_populated_places_simple.geojson, ne_10m_lakes.geojson
# Source: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
param([Parameter(Mandatory)][string]$Src)
$root = Split-Path $PSScriptRoot -Parent
Add-Type -Path (Join-Path $PSScriptRoot 'Prep.cs') -ReferencedAssemblies System.Text.Json, System.Linq, System.Collections, System.Runtime, System.Console, System.Text.Encodings.Web, System.Memory, System.Diagnostics.Process, System.ComponentModel.Primitives, System.Text.Encoding.Extensions
New-Item -ItemType Directory -Force (Join-Path $root 'data') | Out-Null
[Prep]::Run($Src, (Join-Path $root 'data/world.js'))
