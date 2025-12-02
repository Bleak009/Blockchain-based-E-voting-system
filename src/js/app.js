//import "../css/style.css"

const Web3 = require('web3');
const contract = require('@truffle/contract');

const votingArtifacts = require('../../build/contracts/Voting.json');
var VotingContract = contract(votingArtifacts)


window.App = {
  eventStart: async function() { 
    try {
      // Request accounts and wait for user approval
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      const from = accounts && accounts.length ? accounts[0] : undefined;

      // Set provider and defaults for truffle-contract
      VotingContract.setProvider(window.ethereum);
      if (from) {
        VotingContract.defaults({ from, gas: 6654755 });
        App.account = from;
      }
    } catch (e) {
      console.error('Failed to get accounts from wallet:', e);
    }

    VotingContract.deployed().then(function(instance){
     instance.getCountCandidates().then(function(countCandidates){
            // normalize BN -> number for loops
            var count = (countCandidates && countCandidates.toNumber) ? countCandidates.toNumber() : Number(countCandidates);
            // Store instance for use in event handlers
            window.votingInstance = instance;

            // Set up click handlers - use a function that ensures DOM is ready
            function setupHandlers() {
              // Add Candidate handler
              $('#addCandidate').off('click').on('click', function() {
                  var nameCandidate = $('#name').val().trim();
                  var partyCandidate = $('#party').val().trim();
                  
                  // Validate inputs
                  if (!nameCandidate || !partyCandidate) {
                    $('#candidateMessage').html('<span class="text-danger">Please fill in both name and party fields.</span>');
                    return;
                  }
                  
                  // Disable button and show loading
                  $('#addCandidate').prop('disabled', true);
                  $('#candidateMessage').html('<span class="text-info">Adding candidate...</span>');
                  
                  instance.addCandidate(nameCandidate, partyCandidate)
                    .then(function(result) {
                      $('#candidateMessage').html('<span class="text-success">Candidate added successfully! ID: ' + result + '</span>');
                      // Clear form fields
                      $('#name').val('');
                      $('#party').val('');
                      // Re-enable button
                      $('#addCandidate').prop('disabled', false);
                    })
                    .catch(function(err) {
                      console.error("Error adding candidate:", err);
                      $('#candidateMessage').html('<span class="text-danger">Error: ' + (err.message || 'Failed to add candidate') + '</span>');
                      $('#addCandidate').prop('disabled', false);
                    });
              });   
              
              // Add Date handler
              $('#addDate').off('click').on('click', function() {
                  var startDate = Date.parse(document.getElementById("startDate").value)/1000;
                  var endDate = Date.parse(document.getElementById("endDate").value)/1000;

                  // Treat end date as end-of-day (23:59:59) to match user expectation
                  if (!isNaN(endDate)) {
                    endDate = endDate + (24*60*60 - 1);
                  }
                  
                  if (!startDate || !endDate || isNaN(startDate) || isNaN(endDate)) {
                    $('#dateMessage').html('<span class="text-danger">Please select both start and end dates.</span>');
                    return;
                  }
                  
                  $('#addDate').prop('disabled', true);
                  instance.setDates(startDate, endDate)
                    .then(function(rslt) {
                      console.log("Dates set successfully");
                      $('#dateMessage').html('<span class="text-success">Voting dates set successfully!</span>');
                      $('#addDate').prop('disabled', false);
                    })
                    .catch(function(err) {
                      console.error("Error setting dates:", err);
                      $('#dateMessage').html('<span class="text-danger">Error: ' + (err.message || 'Failed to set dates') + '</span>');
                      $('#addDate').prop('disabled', false);
                    });
              });     

              // Get and display dates (for both admin and voting pages) and gate voting by window
              instance.getDates().then(function(result){
                var startSec = (result[0] && result[0].toNumber) ? result[0].toNumber() : Number(result[0]);
                var endSec = (result[1] && result[1].toNumber) ? result[1].toNumber() : Number(result[1]);
                var startDate = new Date(startSec*1000);
                var endDate = new Date(endSec*1000);

                if ($("#dates").length) {
                  $("#dates").text( startDate.toDateString() + " - " + endDate.toDateString());
                }

                if ($("#voteButton").length) {
                  var nowSec = Math.floor(Date.now()/1000);
                  var inWindow = (startSec > 0 && endSec > 0 && startSec <= nowSec && nowSec < endSec);
                  if (!inWindow) {
                    $("#voteButton").prop("disabled", true);
                    $("#msg").html("<p class='text-warning'>Voting is currently closed. Please check the dates above.</p>");
                  }
                }
              }).catch(function(err){ 
                console.error("ERROR! " + err.message)
              });
              
              // Show results button logic (admin page only)
              if ($('#showResults').length) {
                $('#showResults').off('click').on('click', function() {
                  $("#resultsTable").show(); // make the table visible
                  $("#resultsBody").empty(); // clear previous data if any

                  instance.getCountCandidates().then(function(cc) {
                    var total = (cc && cc.toNumber) ? cc.toNumber() : Number(cc);
                    for (var i = 0; i < total; i++) {
                      instance.getCandidate(i + 1).then(function(data) {
                        var id = (data[0] && data[0].toNumber) ? data[0].toNumber() : Number(data[0]);
                        var name = data[1];
                        var party = data[2];
                        var votes = (data[3] && data[3].toNumber) ? data[3].toNumber() : Number(data[3]);

                        var row = `<tr>
                          <td>${name}</td>
                          <td>${party}</td>
                          <td>${votes}</td>
                        </tr>`;
                        $("#resultsBody").append(row);
                      });
                    }
                  }).catch(function(err){
                    console.error("Error fetching results:", err.message);
                  });
                });
              }
              
              // Load candidates for voting page (index.html)
              if ($("#boxCandidate").length) {
                $("#boxCandidate").empty(); // Clear any existing candidates
                
                for (var i = 0; i < count; i++) {
                  instance.getCandidate(i + 1).then(function(data) {
                    var id = (data[0] && data[0].toNumber) ? data[0].toNumber() : Number(data[0]);
                    var name = data[1];
                    var party = data[2];
                    
                    // Create proper table row with radio button
                    var viewCandidates = `<tr>
                      <td>
                        <input class="form-check-input" type="radio" name="candidate" value="${id}" id="candidate${id}">
                        <label class="form-check-label ms-2" for="candidate${id}">${name}</label>
                      </td>
                      <td>${party}</td>
                    </tr>`;
                    $("#boxCandidate").append(viewCandidates);
                  }).catch(function(err) {
                    console.error("Error loading candidate:", err);
                  });
                }
                
                window.countCandidates = count;
              }
              
              // Display account address (voting page only)
              if ($("#accountAddress").length && App.account) {
                $("#accountAddress").html("Your Account: " + App.account);
              }
            }
            
            // Ensure DOM is ready before setting up handlers
            if (document.readyState === 'loading') {
              document.addEventListener('DOMContentLoaded', setupHandlers);
            } else {
              // DOM is already ready
              setupHandlers();
            }
      });

      // Check vote status and enable vote button (voting page only)
      if ($("#voteButton").length) {
        instance.checkVote().then(function (voted) {
          console.log("Vote status:", voted);
          if (voted) {
            $("#voteButton").prop("disabled", true);
            $("#msg").html("<p class='text-warning'>You have already voted.</p>");
          } else {
            // Only enable after date window check runs (above). If message is set to closed, don't re-open.
            if (!$("#msg").text()) {
              $("#voteButton").prop("disabled", false);
            }
          }
        }).catch(function(err) {
          console.error("Error checking vote status:", err);
        });
      }

    }).catch(function(err){ 
      console.error("ERROR! " + err.message)
    })
  },

  vote: function() {    
    var candidateID = $("input[name='candidate']:checked").val();
    if (!candidateID) {
      $("#msg").html("<p>Please vote for a candidate.</p>")
      return
    }
    VotingContract.deployed().then(function(instance){
      // Pre-validate voting window to avoid revert
      return instance.getDates().then(function(result){
        var startSec = (result[0] && result[0].toNumber) ? result[0].toNumber() : Number(result[0]);
        var endSec = (result[1] && result[1].toNumber) ? result[1].toNumber() : Number(result[1]);
        var nowSec = Math.floor(Date.now()/1000);
        if (!(startSec > 0 && endSec > 0 && startSec <= nowSec && nowSec < endSec)){
          throw new Error('Voting is closed or not started yet.');
        }
        return instance;
      })
    }).then(function(instance){
      return instance.vote(parseInt(candidateID)).then(function(result){
        $("#voteButton").attr("disabled", true);
        $("#msg").html("<p>Voted</p>");
         window.location.reload(1);
      }).catch(function(err){
        console.error("Vote transaction failed:", err);
        $("#msg").html(`<p class='text-danger'>Vote failed: ${err && err.message ? err.message : 'Transaction reverted'}</p>`);
      })
    }).catch(function(err){ 
      console.error("ERROR! " + err.message)
    })
  }
}

window.addEventListener("load", function() {
  if (typeof window.ethereum !== "undefined") {
    console.warn("Using provider from wallet (e.g., MetaMask)")
    window.eth = new Web3(window.ethereum)
  } else {
    console.warn("No wallet detected. Falling back to http://127.0.0.1:7545 (Ganache). For production, use a wallet provider.")
    window.eth = new Web3(new Web3.providers.HttpProvider("http://127.0.0.1:7545"))
  }
  window.App.eventStart()

  // Optional: react to account or chain changes
  if (window.ethereum && window.ethereum.on) {
    window.ethereum.on('accountsChanged', function() { window.location.reload(); });
    window.ethereum.on('chainChanged', function() { window.location.reload(); });
  }
})
