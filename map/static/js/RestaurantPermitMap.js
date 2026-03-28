import React, { useEffect, useState } from "react"

import { MapContainer, TileLayer, GeoJSON } from "react-leaflet"

import "leaflet/dist/leaflet.css"

import RAW_COMMUNITY_AREAS from "../../../data/raw/community-areas.geojson"

function YearSelect({ setFilterVal }) {
  // Filter by the permit issue year for each restaurant
  const startYear = 2026
  const years = [...Array(11).keys()].map((increment) => {
    return startYear - increment
  })
  const options = years.map((year) => {
    return (
      <option value={year} key={year}>
        {year}
      </option>
    )
  })

  return (
    <>
      <label htmlFor="yearSelect" className="fs-3">
        Filter by year:{" "}
      </label>
      <select
        id="yearSelect"
        className="form-select form-select-lg mb-3"
        onChange={(e) => setFilterVal(e.target.value)}
      >
        {options}
      </select>
    </>
  )
}

export default function RestaurantPermitMap() {
  const communityAreaColors = ["#eff3ff", "#bdd7e7", "#6baed6", "#2171b5"]

  const [currentYearData, setCurrentYearData] = useState([])
  const [year, setYear] = useState(2026)
  const [mapRenderKey, setMapRenderKey] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const maxNumPermits = currentYearData.length > 0 ? Math.max(...currentYearData.map(d => d.num_permits)) : 0
  const totalPermits = currentYearData.reduce((acc, curr) => acc + curr.num_permits, 0)

  const yearlyDataEndpoint = `/map-data/?year=${year}`

  useEffect(() => {
    setIsLoading(true)
    setError(null)

    fetch(yearlyDataEndpoint)
      .then((res) => {
        if (!res.ok) {
          throw new Error("Failed to fetch permit data")
        }
        return res.json()
      })
      .then((data) => {
        /**
         * TODO: Fetch the data needed to supply to map with data
         */
        setCurrentYearData(data)
        setMapRenderKey(Date.now())
        setIsLoading(false)
      })
      .catch((err) => {
        console.error("Error fetching map data:", err)
        setError(err.message)
        setIsLoading(false)
      })
  }, [yearlyDataEndpoint])


  const permitThresholds = React.useMemo(() => {
    if (currentYearData.length === 0) return { q1: 0, q2: 0, q3: 0 }
    
    const permits = currentYearData.map(d => d.num_permits).sort((a,b) => a - b)
    
    return {
      q1: permits[Math.floor(permits.length * 0.25)],
      q2: permits[Math.floor(permits.length * 0.50)],
      q3: permits[Math.floor(permits.length * 0.75)]
    }
  }, [currentYearData])

  function getColor(numPermits) {
    if (numPermits >= permitThresholds.q3) return communityAreaColors[3]
    if (numPermits >= permitThresholds.q2) return communityAreaColors[2]
    if (numPermits >= permitThresholds.q1) return communityAreaColors[1]
    return communityAreaColors[0]
  }

  function setAreaInteraction(feature, layer) {
    const areaName = feature.properties.community
    const areaData = currentYearData.find(d => d.name === areaName)
    const numPermits = areaData ? areaData.num_permits : 0

    layer.setStyle({
      fillColor: getColor(numPermits),
      weight: 1,
      opacity: 1,
      color: "white",
      fillOpacity: 0.7
    })
    layer.on("mouseover", () => {
      layer.bindPopup(`<strong>${areaName}</strong><br/>Permits: ${numPermits}`)
      layer.openPopup()
    })
  }

  return (
    <>
      <YearSelect filterVal={year} setFilterVal={setYear} />
      <p className="fs-4">
        Restaurant permits issued this year: {totalPermits}
      </p>
      <p className="fs-4">
        Maximum number of restaurant permits in a single area:{" "}
        {maxNumPermits}
      </p>

      {error ? (
        <div className="alert alert-danger" role="alert">
          <strong>Error:</strong> {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="alert alert-info" role="alert">
           Loading data...
        </div>
      ) : null}

      <MapContainer
        id="restaurant-map"
        center={[41.88, -87.62]}
        zoom={10}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png"
        />
        {currentYearData.length > 0 ? (
          <GeoJSON
            data={RAW_COMMUNITY_AREAS}
            onEachFeature={setAreaInteraction}
            key={mapRenderKey}
          />
        ) : null}
      </MapContainer>
    </>
  )
}
