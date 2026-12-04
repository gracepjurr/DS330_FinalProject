var map = L.map('map').setView({lat: -33.8699, lon: 151.2093}, 13); // Set the initial view of the map centered on Sydney, Australia with a zoom level of 13

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap contributors</a>'
}).addTo(map);

L.control.scale({imperial: true, metric: true}).addTo(map);

// Create a legend in the bottom-right corner
var legend = L.control({position: "bottomright"});

legend.onAdd = function(map) {
    var div = L.DomUtil.create("div", "map-legend");

    div.innerHTML =
        "<h4>Victim Injury</h4>" +
        '<div><span style="background: black"></span> Fatal</div>' +
        '<div><span style="background: red"></span> Injured</div>' +
        '<div><span style="background: green"></span> Uninjured</div>' +
        '<div><span style="background: grey"></span> Unknown</div>';

    return div;
};

legend.addTo(map);

// Set up initial marker for the center of Penn State University (this marker will remain green)
//var marker = L.marker([40.798214, -77.859909], {icon: greenIcon});
//marker.addTo(map);

// Add a popup to the marker (this will remain the same for the center of Penn State University)
//marker.bindPopup('A popup appears when you click the marker'); 

// Define a function to determine the color of the marker based on the injury type of the victim.
function InjuryColor(Victim_injury) {

    var injury = (Victim_injury || "").trim().toLowerCase();

    if (injury === "fatal") {
        return blackIcon;
    } else if (injury === "uninjured") {
        return greenIcon;
    } else if (injury === "injured" || injury === "injury") {
        return redIcon;
    } else { // for missing or unknown injury types, use grey
        return greyIcon;
    }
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

        var marker = L.marker(
            [latitude, longitude],
            {icon: InjuryColor(data[j].Victim_injury)}
        );

        // Add marker to the marker layer
        marker.addTo(markerLayer);

        // Add popup information
        marker.bindPopup(content);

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
// Load the CSV data and create markers for each reported crime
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

    // Initially display all incidents
    displayMarkers(sharkData);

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
