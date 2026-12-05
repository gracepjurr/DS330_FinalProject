var map = L.map('map').setView({lat: -33.8699, lon: 151.2093}, 13); // Set the initial view of the map centered on Sydney, Australia with a zoom level of 13

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a>'
}).addTo(map);

L.control.scale({imperial: true, metric: true}).addTo(map);

var colorSelect = document.getElementById("colorBy");
var colorPalette = [
    {color: "#2874a6", icon: blueIcon},
    {color: "#ad7917", icon: goldIcon},
    {color: "#c0392b", icon: redIcon},
    {color: "#398439", icon: greenIcon},
    {color: "#d2691e", icon: orangeIcon},
    {color: "#7651a3", icon: violetIcon},
    {color: "#222", icon: blackIcon}
];
var unknownStyle = {color: "#777", icon: greyIcon};
var otherStyle = {color: "#b39900", icon: yellowIcon};
var injuryColors = new Map([
    ["fatal", colorPalette[6]],
    ["injured", colorPalette[2]],
    ["uninjured", colorPalette[3]],
    ["unknown", unknownStyle]
]);

var legend = L.control({position: "bottomright"});
legend.onAdd = function() {
    var container = L.DomUtil.create("div", "map-legend");
    L.DomEvent.disableScrollPropagation(container);
    L.DomEvent.disableClickPropagation(container);
    return container;
};
legend.addTo(map);

function getColorCategory(incident, column) {
    var value = (incident[column] || "").trim().toLowerCase();
    if (value === "" || value === "na" || value === "unknown") {
        return "unknown";
    }
    if (column === "Victim_injury" && value === "injury") {
        return "injured";
    }
    return value;
}

function getCategoryColors(column) {
    if (column === "Victim_injury") {
        return injuryColors;
    }

    // Use the full dataset so filtering never changes a category's color.
    var counts = new Map();
    sharkData.forEach(function(incident) {
        var category = getColorCategory(incident, column);
        counts.set(category, (counts.get(category) || 0) + 1);
    });
    counts.delete("unknown");

    var categories = [...counts.keys()].sort(function(a, b) {
        return counts.get(b) - counts.get(a) || a.localeCompare(b);
    });
    var colors = new Map();
    categories.slice(0, colorPalette.length).forEach(function(category, index) {
        colors.set(category, colorPalette[index]);
    });
    if (categories.length > colorPalette.length) {
        colors.set("Other", otherStyle);
    }
    colors.set("unknown", unknownStyle);
    return colors;
}

function updateLegend(colors) {
    var container = legend.getContainer();
    var heading = document.createElement("h4");
    heading.textContent = colorSelect.options[colorSelect.selectedIndex].text;
    container.replaceChildren(heading);

    colors.forEach(function(style, category) {
        var row = document.createElement("div");
        var swatch = document.createElement("span");
        swatch.style.backgroundColor = style.color;
        row.append(swatch, category.charAt(0).toUpperCase() + category.slice(1));
        container.appendChild(row);
    });
}

// Store the complete CSV dataset
var sharkData = [];

// Create a layer to hold all incident markers
var markerLayer = L.layerGroup().addTo(map);

// Populate a dropdown using unique values from the CSV
function populateFilter(filterID, columnName) {

    var select = document.getElementById(filterID);

    // Get all unique, non-empty values from the column
    var values = [...new Set(
        sharkData.map(function(d) {
            return (d[columnName] || "").trim();
        })
    )];

    // Remove empty values and sort the remaining values
    values = values.filter(function(value) {
        return value !== "";
    }).sort(function(a, b) {
        return a.localeCompare(b, undefined, {numeric: true});
    });

    // Add each unique value to the dropdown
    values.forEach(function(value) {

        var option = document.createElement("option");

        option.value = value;
        option.textContent = value;

        select.appendChild(option);
    });
}

// Display markers for the provided dataset
function displayMarkers(data) {

    // Remove previously displayed markers
    markerLayer.clearLayers();

    var colorColumn = colorSelect.value;
    var colors = getCategoryColors(colorColumn);
    updateLegend(colors);

    var count = 0;

    for (var j = 0; j < data.length; j++) {

        var latitude = parseFloat(data[j].Latitude);
        var longitude = parseFloat(data[j].Longitude);

        // Skip incidents with missing or invalid coordinates
        if (!Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            Math.abs(latitude) > 90 ||
            Math.abs(longitude) > 180) {
            continue;
        }

        var content =
            "Year: " + data[j].Incident_year +
            "<br>Location: " + data[j].Location +
            "<br>Shark Type: " + data[j].Shark_common_name +
            "<br>Provoked Status: " + data[j].Provoked_Status +
            "<br>Victim Activity: " + data[j].Victim_activity +
            "<br>Victim Gender: " + data[j].Victim_gender +
            "<br>Victim Injury: " + data[j].Victim_injury;

        var category = getColorCategory(data[j], colorColumn);
        var style = colors.get(category) || colors.get("Other") || unknownStyle;
        var marker = L.marker(
            [latitude, longitude],
            {icon: style.icon}
        );

        // Add marker to the marker layer
        marker.addTo(markerLayer);

        // Add popup information
        var popup = document.createElement("div");
        popup.className = "incident-popup";
        popup.style.borderColor = style.color;
        popup.innerHTML = content;
        marker.bindPopup(popup);

        count++;
    }

    // Update the number of visible incidents
    document.getElementById("incidentCount").textContent =
        "Showing " + count + " of " +
        sharkData.length + " incidents";
}

// Filter the dataset based on the selected options
function applyFilters() {

    var shark = document.getElementById("sharkFilter").value;
    var attack = document.getElementById("attackFilter").value;
    var gender = document.getElementById("genderFilter").value;
    var activity = document.getElementById("activityFilter").value;
    var injury = document.getElementById("injuryFilter").value;
    var year = document.getElementById("yearFilter").value;

    var filteredData = sharkData.filter(function(d) {

        return (
            (shark === "all" ||
                (d.Shark_common_name || "").trim() === shark) &&

            (attack === "all" ||
                (d.Provoked_Status || "").trim() === attack) &&

            (gender === "all" ||
                (d.Victim_gender || "").trim() === gender) &&

            (activity === "all" ||
                (d.Victim_activity || "").trim() === activity) &&

            (injury === "all" ||
                (d.Victim_injury || "").trim() === injury) &&

            (year === "all" ||
                (d.Incident_year || "").trim() === year)
        );
    });

    // Redraw the map using only matching incidents
    displayMarkers(filteredData);
}
// Load the CSV data
d3.csv("sharkData.csv").then(function(data) {

    // Store the complete dataset
    sharkData = data;

    // Populate each filter using the appropriate CSV column
    populateFilter("sharkFilter", "Shark_common_name");
    populateFilter("attackFilter", "Provoked_Status");
    populateFilter("genderFilter", "Victim_gender");
    populateFilter("activityFilter", "Victim_activity");
    populateFilter("injuryFilter", "Victim_injury");
    populateFilter("yearFilter", "Incident_year");

    applyFilters();

}).catch(function(error) {
    console.error("Error loading shark data:", error);
});

// Event listeners for filter changes
document.getElementById("sharkFilter").addEventListener("change", applyFilters);
document.getElementById("attackFilter").addEventListener("change", applyFilters);
document.getElementById("genderFilter").addEventListener("change", applyFilters);
document.getElementById("activityFilter").addEventListener("change", applyFilters);
document.getElementById("injuryFilter").addEventListener("change", applyFilters);
document.getElementById("yearFilter").addEventListener("change", applyFilters);

colorSelect.addEventListener("change", applyFilters);

document.getElementById("resetFilters").addEventListener("click", function() {
    document.querySelectorAll(".filter-panel select").forEach(function(select) {
        select.selectedIndex = 0;
    });
    applyFilters();
});
